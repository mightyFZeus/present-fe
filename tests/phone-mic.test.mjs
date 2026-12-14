import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";
import axios from "axios";

process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example";
const load = createRequire(import.meta.url);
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
  const svg = pairingQR("https://prezntly.com/mic#012345");
  assert.equal(createHash("sha256").update(svg).digest("hex"),
    "590d531623ff23741c6748c447e40bd7bb2f365d021bcc6762dfb62ba8059255");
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
