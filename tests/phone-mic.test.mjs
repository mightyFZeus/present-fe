import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";
import axios from "axios";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example";
const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const { pairingQR } = load("../src/features/phoneMic/qr.ts");
const { PhoneInput } = load("../src/features/phoneMic/PhoneInput.ts");
const { api } = load("../src/store/services/api.ts");
const { makeStore } = load("../src/store/store.ts");
const { sessionEstablished, sessionCleared } = load("../src/features/auth/authSlice.ts");
const { CaptureController } = load("../src/features/audio/CaptureController.ts");
const { presentationsApi } = load("../src/features/presentations/presentationsApi.ts");
const { deckSelected, snapshotChanged } = load("../src/features/workspace/workspaceSlice.ts");

test("the local QR preserves a leading zero and long URLs use manual entry", () => {
  // Fixed rendering decoded independently with Core Image.
  const svg = pairingQR("https://klydie.com/mic#012345");
  assert.equal(createHash("sha256").update(svg).digest("hex"),
    "307e50b74262a631884cd16b750821851c7ef1536ca88be2de9bca85e861bc5f");
  assert.ok(pairingQR("x".repeat(53)));
  assert.equal(pairingQR("x".repeat(54)), undefined);
});

function globalStub(t, name, value) {
  const before = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true });
  t.after(() => {
    if (before) Object.defineProperty(globalThis, name, before);
    else Reflect.deleteProperty(globalThis, name);
  });
}

class Socket {
  sent = [];
  readyState = 1;
  send(data) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; }
  emit(type, value) { this.onmessage?.({ data: JSON.stringify({ type, value }) }); }
}

async function fixture(t) {
  const window = Object.assign(new EventTarget(), { location: { pathname: "/workspace" } });
  globalStub(t, "window", window);
  const socket = new Socket();
  const urls = [];
  const ticket = "c".repeat(64);
  const client = axios.create({ adapter: async (config) => {
    urls.push(config.url);
    return { status: 201, config, headers: {}, data: { data: {
      ticket, expiresAt: new Date(Date.now() + 60000).toISOString(),
    } } };
  } });
  const store = makeStore({ client, socketFactory: (url) => {
    assert.equal(url, "wss://api.example/v1/phone-mics/connect");
    return socket;
  } });
  const id = crypto.randomUUID();
  const auth = store.getState().auth;
  store.dispatch(sessionEstablished({
    generation: auth.generation, attempt: auth.loginAttempt, accessToken: "test",
    expiresAt: Date.now() + 60000, user: { id },
  }));
  const deck = { id, filename: "demo.pdf", status: "ready" };
  store.dispatch(deckSelected(deck));
  store.dispatch(snapshotChanged({ snapshot: {
    displayedSlideId: id, mainSlideId: id, visitedSlideIds: [id],
    returnPointId: null, version: 1, held: false,
  }, source: "control", at: 0 }));
  await store.dispatch(presentationsApi.util.upsertQueryData("getPresentation", id, deck));
  let local = 0;
  const capture = new CaptureController(store, {
    context: () => ({ resume: async () => {}, close: async () => {} }),
    media: async () => { local++; throw Error("unexpected computer microphone"); },
  });
  capture.attach();
  t.after(() => { capture.detach(); store.dispatch(sessionCleared({ signedOut: true })); store.dispatch(api.util.resetApiState()); });
  await capture.phone.pair();
  socket.onopen();
  assert.deepEqual(socket.sent, [{ type: "host_v2", value: ticket }]);
  socket.emit("waiting", "012345");
  assert.equal(capture.phone.code, "012345");
  assert.ok(!JSON.stringify(store.getState()).includes(ticket));
  assert.ok(!JSON.stringify(store.getState()).includes("012345"));
  return { socket, capture, store, urls, local: () => local };
}

test("pairing and missing phone audio do not open a paid session or the local microphone", async (t) => {
  const { capture, store, socket, urls, local } = await fixture(t);
  await capture.start();
  socket.emit("confirm", "0098");
  assert.equal(socket.sent.length, 1);
  capture.phone.approve();
  assert.equal(socket.sent.at(-1).type, "approve");
  socket.emit("ready");
  const startup = capture.start();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(socket.sent.at(-1).type, "start");
  socket.onclose();
  await startup;
  assert.equal(store.getState().workspace.phone, "lost");
  assert.equal(store.getState().workspace.mic.status, "held");
  await capture.start();
  assert.equal(local(), 0);
  assert.deepEqual(urls, ["/v1/phone-mics"]);
});

for (const reason of ["deck", "logout", "stop", "rejection"]) {
  test(reason + " clears a pending pair and releases the socket", async (t) => {
    const { store, capture, socket } = await fixture(t);
    if (reason === "deck") store.dispatch(deckSelected({ id: crypto.randomUUID(), filename: "next.pdf" }));
    if (reason === "logout") store.dispatch(sessionCleared({ signedOut: true }));
    if (reason === "stop") capture.stop();
    if (reason === "rejection") { socket.emit("confirm", "0013"); capture.phone.disconnect(); }
    assert.equal(socket.readyState, 3);
    assert.equal(capture.phone.code, "");
    assert.equal(store.getState().workspace.phone, "computer");
  });
}

test("disconnect releases a microphone that arrives after its permission prompt", async (t) => {
  const window = Object.assign(new EventTarget(), { isSecureContext: true, RTCPeerConnection: class {} });
  const socket = new Socket();
  let grant;
  let stopped = false;
  const mediaDevices = Object.assign(new EventTarget(), {
    getUserMedia: () => new Promise((resolve) => { grant = resolve; }),
  });
  globalStub(t, "window", window);
  globalStub(t, "document", new EventTarget());
  globalStub(t, "navigator", { mediaDevices });
  globalStub(t, "cancelAnimationFrame", () => {});
  globalStub(t, "WebSocket", class { constructor() { return socket; } });
  globalStub(t, "AudioContext", class { async resume() {} async close() {} });
  let state;
  const phone = new PhoneInput((s) => { state = s; });
  phone.pair("123456");
  socket.onopen();
  socket.emit("confirm", "9999");
  await phone.enable();
  assert.equal(grant, undefined);
  socket.emit("connected");
  const enabling = phone.enable();
  phone.disconnect();
  grant({ getTracks: () => [{ stop() { stopped = true; } }] });
  await enabling;
  assert.ok(stopped);
  assert.equal(state.status, "idle");
  assert.deepEqual(socket.sent, [{ type: "phone_v2", value: "123456" }]);
});

test("the remote audio element consumes the track silently and releases it on disconnect", async (t) => {
  const { MicLink } = load("../src/features/phoneMic/MicLink.ts");
  const socket = new Socket();
  const track = { kind: "audio" };
  const players = [];
  let closed = false;
  globalStub(t, "window", new EventTarget());
  globalStub(t, "MediaStream", class { constructor(tracks) { this.tracks = tracks; } });
  globalStub(t, "Audio", class {
    async play() { players.push(this); this.playedMuted = this.muted; }
    pause() { this.paused = true; }
  });
  globalStub(t, "RTCPeerConnection", class {
    iceGatheringState = "complete";
    async setRemoteDescription() { this.ontrack({ track, receiver: { track } }); }
    async createAnswer() { return { type: "answer", sdp: "v=0" }; }
    async setLocalDescription(d) { this.localDescription = d; }
    close() { closed = true; }
  });
  const link = new MicLink("host", "test", "https://api.example", () => socket, {
    event() {}, lost() { assert.fail("unexpected connection loss"); },
  });
  socket.onopen();
  socket.emit("approved");
  socket.emit("offer", "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n");
  await new Promise((resolve) => setImmediate(resolve));
  const [playback] = players;
  assert.equal(playback.playedMuted, true);
  assert.equal(playback.srcObject.tracks[0], track);
  link.close();
  assert.equal(playback.paused, true);
  assert.equal(playback.srcObject, null);
  assert.equal(closed, true);
});

test("failed direct audio keeps approval and waits for a fresh relay frame before billing", async (t) => {
  const { capture, store, socket, urls, local } = await fixture(t);
  const peers = [];
  globalStub(t, "RTCPeerConnection", class {
    constructor() { peers.push(this); }
    close() { this.closed = true; }
  });
  socket.emit("confirm", "0021");
  capture.phone.approve();
  socket.emit("approved", "relay");
  const [peer] = peers;
  peer.connectionState = "failed";
  peer.onconnectionstatechange();
  assert.equal(socket.sent.at(-1).type, "relay");
  assert.equal(socket.readyState, 1);
  assert.equal(peer.closed, true);
  socket.emit("relay");
  peer.connectionState = "closed";
  peer.onconnectionstatechange();
  assert.equal(store.getState().workspace.phone, "paused");
  assert.equal(capture.phone.relay, true);
  socket.emit("ready");
  const op = capture.start();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(socket.sent.at(-1).type, "relay_start");
  socket.emit("streaming");
  await new Promise((resolve) => setTimeout(resolve, 130));
  assert.deepEqual(urls, ["/v1/phone-mics"]);
  socket.onmessage({ data: new ArrayBuffer(1600) });
  await op;
  assert.equal(urls.length, 2);
  assert.match(urls[1], /live-sessions$/);
  assert.equal(local(), 0);
  // The fixture rejects live creation. Release the mic but preserve the pair.
  assert.equal(socket.sent.at(-1).type, "hold");
  assert.equal(socket.readyState, 1);
  capture.stop();
});

test("a blocked peer connection negotiates relay without a new code or stale direct commands", async (t) => {
  const { MicLink } = load("../src/features/phoneMic/MicLink.ts");
  globalStub(t, "window", new EventTarget());
  globalStub(t, "RTCPeerConnection", class { constructor() { throw new Error("Blocked"); } });
  const socket = new Socket();
  const events = [];
  const link = new MicLink("phone", "001492", "https://api.example", () => socket, {
    event(type) { events.push(type); }, lost() { assert.fail("unexpected connection loss"); },
  });
  socket.onopen();
  socket.emit("approved", "relay");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(socket.sent.at(-1).type, "relay");
  socket.emit("relay");
  socket.emit("answer", "v=0");
  link.send("ready");
  link.send("streaming");
  assert.deepEqual(events, ["approved", "relay"]);
  assert.deepEqual(socket.sent.map((event) => event.type),
    ["phone_v2", "relay", "relay_ready", "relay_streaming"]);
  link.close();
});

function controlsChannel() {
  return {
    sent: [], revision: 1, label: "klydie-following", readyState: "open",
    send(data) {
      const [value, revision] = data.split(":");
      this.revision = Number(revision);
      this.sent.push(value);
    },
    emit(value, revision = this.revision) {
      this.onmessage?.({ data: typeof value === "string" ? value + ":" + revision : value });
    },
    close() { this.readyState = "closed"; this.onclose?.(); },
  };
}

async function livePhone(t, relay, { deferAttach, mediaSession, delayedWake, channel } = {}) {
  const socket = new Socket();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  let phone;
  t.after(() => phone?.disconnect());
  const track = {
    readyState: "live", muted: false, getSettings: () => ({}),
    stop() { this.readyState = "ended"; },
  };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const audio = {};
  let attached, finishAttach;
  let captures = 0;
  const wake = { released: false, async release() { this.released = true; } };
  const mediaDevices = Object.assign(new EventTarget(), {
    async getUserMedia() { captures++; return stream; },
    async enumerateDevices() { return []; },
  });
  globalStub(t, "window", Object.assign(new EventTarget(), { isSecureContext: true }));
  globalStub(t, "document", doc);
  globalStub(t, "navigator", {
    mediaDevices, mediaSession, wakeLock: { request: async () => delayedWake ?? wake },
  });
  globalStub(t, "cancelAnimationFrame", () => {});
  globalStub(t, "requestAnimationFrame", () => 1);
  globalStub(t, "WebSocket", class { constructor() { return socket; } });
  globalStub(t, "RTCPeerConnection", class {
    iceGatheringState = "complete";
    createDataChannel = channel ? () => channel : undefined;
    addTransceiver() {
      audio.peer = this;
      audio.sender = { replaceTrack(next) {
        attached = next;
        if (next && deferAttach) return new Promise((resolve) => { finishAttach = resolve; });
        return Promise.resolve();
      } };
      return { sender: audio.sender };
    }
    async createOffer() { return { type: "offer", sdp: "v=0" }; }
    async setLocalDescription(description) {
      this.localDescription = description;
      this.connectionState = "connected";
      this.onconnectionstatechange();
    }
    close() {}
  });
  globalStub(t, "AudioContext", class {
    constructor() { audio.context = this; }
    audioWorklet = { async addModule() {} };
    currentTime = 1;
    async resume() { this.state = "running"; }
    async close() { this.state = "closed"; }
    createAnalyser() { return { getFloatTimeDomainData() {} }; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createGain() { return { gain: {}, connect() {}, disconnect() {} }; }
  });
  globalStub(t, "AudioWorkletNode", class {
    constructor() { audio.worklet = this; }
    port = { postMessage(message) { this.revision = message.revision; } };
    connect() {}
    disconnect() {}
  });
  let state;
  phone = new PhoneInput((next) => { state = next; });
  phone.pair("123456");
  socket.onopen();
  socket.emit("approved", "relay");
  await new Promise((resolve) => setImmediate(resolve));
  if (relay) socket.emit("relay");
  await phone.enable();
  assert.equal(state.status, "ready");
  return {
    socket, phone, wake, track, ...audio,
    details: () => state,
    state: () => state.status, issue: () => state.issue, attached: () => attached, captures: () => captures,
    hide(hidden = true) { doc.hidden = hidden; doc.dispatchEvent(new Event("visibilitychange")); },
    async start(expected = "streaming") {
      socket.emit("start");
      await new Promise((resolve) => setImmediate(resolve));
      if (!deferAttach) assert.equal(state.status, expected);
    },
    finishAttach() { finishAttach(); },
  };
}

test("phone microphone notices distinguish a mute, denied permission and intentional Hold", async (t) => {
  const mic = await livePhone(t, false);
  await mic.start();
  const lateMute = mic.track.onmute;
  lateMute();
  assert.equal(mic.state(), "paused");
  assert.equal(mic.issue(), "muted");
  assert.equal(mic.track.onmute, null);
  mic.phone.dismissNotice();
  lateMute();
  assert.equal(mic.issue(), undefined);

  const denied = t.mock.method(navigator.mediaDevices, "getUserMedia", async () => {
    throw new DOMException("Denied", "NotAllowedError");
  });
  await mic.phone.enable();
  assert.equal(mic.issue(), "blocked");
  denied.mock.restore();
  mic.track.readyState = "live";
  await mic.phone.enable();
  assert.equal(mic.state(), "ready");
  assert.equal(mic.issue(), undefined);
  mic.phone.pause();
  assert.equal(mic.issue(), undefined);
});

test("a live direct track survives a hidden page and a suspended meter until Hold", async (t) => {
  const mic = await livePhone(t, false);
  await mic.start();
  mic.hide();
  assert.equal(mic.state(), "streaming");
  mic.context.state = "suspended";
  mic.context.onstatechange();
  assert.equal(mic.attached(), mic.track);
  assert.equal(mic.track.readyState, "live");
  assert.ok(mic.wake.released);
  mic.hide(false);
  assert.equal(mic.state(), "streaming");
  assert.equal(mic.captures(), 1);
  mic.hide();
  mic.socket.emit("hold");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(mic.attached(), null);
  mic.hide(false);
  assert.equal(mic.state(), "paused");
  assert.equal(mic.captures(), 1);
});

test("the relay forwards fresh audio while hidden and stops if its audio processor stops", async (t) => {
  const mic = await livePhone(t, true);
  await mic.start();
  const sent = [];
  mic.socket.send = (data) => sent.push(data);
  const port = mic.worklet.port;
  const deliver = port.onmessage;
  const frame = { data: { type: "pcm", time: 1, revision: port.revision, buffer: new ArrayBuffer(1600) } };
  mic.hide();
  deliver(frame);
  assert.equal(sent[0], frame.data.buffer);
  mic.context.state = "suspended";
  mic.context.onstatechange();
  assert.equal(mic.state(), "paused");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(JSON.parse(sent.at(-1)).type, "paused");
  mic.hide(false);
  deliver(frame);
  assert.equal(sent.length, 2);
  assert.equal(mic.captures(), 1);
});

test("hiding a local microphone test prevents a hidden start", async (t) => {
  const mic = await livePhone(t, false, { deferAttach: true });
  mic.hide();
  mic.socket.emit("start");
  mic.hide(false);
  assert.equal(mic.state(), "paused");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(mic.socket.sent.some((m) => m.type === "streaming"), false);
});

test("hiding the phone before attachment completes cancels the pending start", async (t) => {
  const mic = await livePhone(t, false, { deferAttach: true });
  await mic.start();
  mic.hide();
  mic.finishAttach();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(mic.state(), "paused");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(mic.socket.sent.some((m) => m.type === "streaming"), false);
});

for (const action of ["mute", "disconnect", "pagehide", "interruption"]) {
  test(action + " still ends a hidden live microphone without automatic restart", async (t) => {
    const mic = await livePhone(t, false);
    await mic.start();
    mic.hide();
    assert.equal(mic.state(), "streaming");
    if (action === "mute") mic.phone.pause();
    if (action === "disconnect") mic.phone.disconnect();
    if (action === "pagehide") window.dispatchEvent(new Event("pagehide"));
    if (action === "interruption") mic.track.onmute();
    mic.hide(false);
    assert.equal(mic.track.readyState, "ended");
    assert.equal(mic.state(), ["mute", "interruption"].includes(action) ? "paused" : "idle");
    assert.equal(mic.captures(), 1);
  });
}

test("a delayed wake lock cannot force the live screen to stay on", async (t) => {
  let grant;
  const delayedWake = new Promise((resolve) => { grant = resolve; });
  const mic = await livePhone(t, true, { delayedWake });
  await mic.start();
  grant(mic.wake);
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(mic.wake.released);
  assert.equal(mic.state(), "streaming");
});

for (const action of ["togglemicrophone", "hangup"]) {
  test("background media control " + action + " stops the current mic only", async (t) => {
    const controls = new Map();
    const active = [];
    const mediaSession = {
      setActionHandler(name, handler) { controls.set(name, handler); },
      async setMicrophoneActive(value) { active.push(value); },
    };
    const mic = await livePhone(t, false, { mediaSession });
    await mic.start();
    mic.hide();
    const stop = controls.get(action);
    stop();
    stop();
    assert.equal(mic.state(), action === "hangup" ? "idle" : "paused");
    assert.equal(mic.track.readyState, "ended");
    assert.equal(controls.get(action), null);
    assert.deepEqual(active, [true, false]);
    assert.equal(mic.captures(), 1);
  });
}

test("a failed start message cannot leave active system media controls", async (t) => {
  const active = [];
  const mic = await livePhone(t, true, {
    mediaSession: { setMicrophoneActive(value) { active.push(value); } },
  });
  mic.socket.send = () => { throw Error("Closed"); };
  await mic.start("idle");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(active.includes(true), false);
});

test("a direct failure while hidden stops capture before the relay answers", async (t) => {
  const mic = await livePhone(t, false);
  await mic.start();
  mic.hide();
  mic.peer.connectionState = "failed";
  mic.peer.onconnectionstatechange();
  assert.equal(mic.state(), "linking");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(mic.socket.sent.at(-1).type, "relay");
  mic.socket.emit("relay");
  mic.hide(false);
  assert.equal(mic.state(), "paused");
  assert.equal(mic.captures(), 1);
});

test("background relay silence must be continuous and exactly zero before Following pauses", async (t) => {
  const mic = await livePhone(t, true);
  await mic.start();
  mic.socket.send = () => {};
  const port = mic.worklet.port;
  const samples = new Int16Array(800);
  const deliver = (time = 1) => port.onmessage({ data: {
    type: "pcm", time, revision: port.revision, buffer: samples.buffer,
  } });
  for (let i = 0; i < 200; i++) deliver();
  assert.equal(mic.state(), "streaming");
  mic.hide();
  for (let i = 0; i < 159; i++) deliver();
  samples[5] = 1;
  deliver();
  samples[5] = 0;
  for (let i = 0; i < 159; i++) deliver();
  deliver(0.5); // A dropped frame breaks the streak.
  for (let i = 0; i < 159; i++) deliver();
  assert.equal(mic.state(), "streaming");
  deliver();
  assert.equal(mic.state(), "paused");
  assert.equal(mic.track.readyState, "ended");
  mic.hide(false);
  assert.equal(mic.captures(), 1);
});

test("direct audio pauses only if hidden input keeps advancing with no change in energy", async (t) => {
  const mic = await livePhone(t, false);
  await mic.start();
  let tick;
  globalStub(t, "setInterval", (sample) => { tick = sample; return 1; });
  const source = { type: "media-source", kind: "audio", totalAudioEnergy: 2, totalSamplesDuration: 1 };
  mic.sender.getStats = async () => [source];
  mic.hide();
  await tick();
  source.totalSamplesDuration += 9;
  source.totalAudioEnergy += 0.000001;
  await tick();
  await tick();
  assert.equal(mic.state(), "streaming");
  source.totalSamplesDuration += 8;
  await tick();
  assert.equal(mic.state(), "paused");
  assert.equal(mic.track.readyState, "ended");
  mic.hide(false);
  assert.equal(mic.captures(), 1);
});

test("after a hidden interruption, a manual retry keeps the screen awake until muted", async (t) => {
  const mic = await livePhone(t, true);
  await mic.start();
  mic.hide();
  mic.track.onmute();
  mic.hide(false);
  assert.equal(mic.state(), "paused");
  mic.track.readyState = "live";
  mic.wake.released = false;
  await mic.phone.enable();
  await mic.start();
  assert.equal(mic.wake.released, false);
  mic.phone.pause();
  assert.equal(mic.wake.released, true);
});

test("phone controls reflect only host-confirmed Following, separate from microphone status", () => {
  const { PhoneFollowingControls } = load("../src/features/phoneMic/PhonePage.tsx");
  const view = (following, status = "ready") => renderToStaticMarkup(React.createElement(
    PhoneFollowingControls, { state: { following, status }, command() {} },
  ));
  assert.equal(view(undefined, "streaming"), "");
  assert.equal(view("off", "paused"), "");
  assert.match(view("ready"), /Start following/);
  assert.doesNotMatch(view("ready"), /Stop following/);
  assert.match(view("starting"), /Starting…/);
  assert.match(view("live", "streaming"), /Hold/);
  assert.match(view("reconnecting", "streaming"), /Hold/);
  assert.match(view("reconnecting", "streaming"), /Stop following/);
  assert.match(view("held", "paused"), /Resume/);
  for (const phase of ["starting", "live", "held", "resumable"]) {
    assert.match(view(phase), /Stop following/);
  }
});

test("a phone tap requests start once, releases on Hold and waits for fresh readiness on Resume", async (t) => {
  const channel = controlsChannel();
  const mic = await livePhone(t, false, { channel });
  const { phone } = mic;
  phone.command("start");
  channel.emit("ready");
  assert.deepEqual(channel.sent, []);
  phone.command("start");
  phone.command("start");
  assert.deepEqual(channel.sent, ["start"]);
  assert.equal(mic.state(), "ready");
  channel.emit("starting");
  await mic.start();
  assert.equal(mic.details().following, "starting");
  channel.emit("live");
  phone.command("hold");
  assert.equal(mic.track.enabled, false);
  channel.emit("held");
  assert.equal(mic.details().pending, "hold");
  mic.socket.emit("hold");
  assert.equal(mic.socket.sent.filter(({ type }) => type === "paused").length, 1);
  assert.equal(mic.track.readyState, "ended");
  assert.equal(mic.state(), "paused");
  mic.track.readyState = "live";
  mic.track.enabled = true;
  phone.command("resume");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(mic.captures(), 2);
  assert.equal(mic.state(), "ready");
  assert.deepEqual(channel.sent, ["start", "hold"]);
  channel.emit("resumable");
  channel.emit("resumable"); // A rejection must never retry automatically.
  assert.deepEqual(channel.sent, ["start", "hold", "resume"]);
  channel.emit("starting");
  await mic.start();
  channel.emit("live");
  phone.command("stop");
  assert.equal(mic.track.enabled, false);
  channel.emit("stopped");
  assert.equal(mic.state(), "idle");
  assert.equal(mic.track.readyState, "ended");
  assert.equal(channel.readyState, "closed");
  assert.deepEqual(channel.sent, ["start", "hold", "resume", "stop"]);
});

test("a late live update cannot cancel Stop while the phone waits for confirmation", async (t) => {
  const channel = controlsChannel();
  const mic = await livePhone(t, false, { channel });
  channel.emit("starting");
  await mic.start();
  mic.phone.command("stop");
  channel.emit("live");
  assert.equal(mic.details().pending, "stop");
  assert.equal(mic.track.enabled, false);
  channel.close();
  assert.equal(mic.track.readyState, "ended");
  assert.equal(mic.socket.sent.at(-1).type, "paused");
});

test("relay fallback drops stale controls and requires fresh microphone consent", async (t) => {
  const channel = controlsChannel();
  const mic = await livePhone(t, false, { channel });
  channel.emit("ready");
  mic.socket.emit("relay");
  channel.emit("live");
  mic.phone.command("start");
  assert.equal(mic.details().following, undefined);
  assert.equal(mic.state(), "paused");
  assert.deepEqual(channel.sent, []);
});

test("only a current approved phone can request startup and cancel it before billing", async (t) => {
  const { store, socket, capture, urls, local } = await fixture(t);
  const doc = { hidden: true };
  globalStub(t, "document", doc);
  const pc = { close() {} };
  globalStub(t, "RTCPeerConnection", class {
    constructor() { return pc; }
  });
  socket.emit("confirm", "1234");
  capture.phone.approve();
  socket.emit("approved", "relay");
  pc.connectionState = "connected";
  pc.onconnectionstatechange();
  const channel = controlsChannel();
  pc.ondatachannel({ channel });
  assert.deepEqual(channel.sent, ["off"]);
  channel.emit("start");
  socket.emit("ready");
  channel.emit("start");
  assert.equal(store.getState().workspace.mic.status, "off");
  doc.hidden = false;
  const stale = channel.revision;
  socket.emit("paused");
  socket.emit("ready");
  assert.notEqual(channel.revision, stale);
  channel.emit("start", stale);
  channel.onmessage({ data: "start" });
  assert.equal(store.getState().workspace.mic.status, "off");
  for (const invalid of ["resume", "stop", "hold", "live", "next", { type: "start" }]) channel.emit(invalid);
  assert.equal(store.getState().workspace.mic.status, "off");
  channel.emit("start");
  channel.emit("start");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(store.getState().workspace.mic.status, "permission");
  assert.equal(socket.sent.filter((msg) => msg.type === "start").length, 1);
  assert.equal(channel.sent.at(-1), "starting");
  channel.emit("stop");
  channel.emit("start");
  assert.equal(channel.sent.at(-1), "stopped");
  assert.equal(store.getState().workspace.phone, "computer");
  assert.equal(store.getState().workspace.mic.status, "off");
  assert.equal(local(), 0);
  assert.deepEqual(urls, ["/v1/phone-mics"]);
});
