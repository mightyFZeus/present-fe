import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolveObjectURL } from "node:buffer";
import axios from "axios";
import { PcmStreamEncoder, pcm16, lowpass } from "../public/audio/pcm-resampler.mjs";

process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
const load = createRequire(import.meta.url);
const { makeStore } = load("../src/store/store.ts");
const { api } = load("../src/store/services/api.ts");
const { presentationsApi } = load("../src/features/presentations/presentationsApi.ts");
const { logout } = load("../src/features/auth/authThunks.ts");
const { sessionEstablished } = load("../src/features/auth/authSlice.ts");
const { releaseAsset } = load("../src/features/presentations/presentationThunks.ts");
const { liveConnecting, liveEventReceived } = load("../src/features/live/liveSlice.ts");
const { deckSelected, snapshotChanged, micChanged, micNoticeDismissed } = load("../src/features/workspace/workspaceSlice.ts");
const { initialSnapshot, manualSlide, proposalSnapshot } = load("../src/features/workspace/navigationHelpers.ts");
const { StateBridge } = load("../src/features/workspace/StateBridge.ts");
const { SlideAssets } = load("../src/features/workspace/SlideAssets.ts");
const { WorkspaceController } = load("../src/features/workspace/WorkspaceController.ts");
const { CaptureController } = load("../src/features/audio/CaptureController.ts");
const { GoogleIdentityBroker } = load("../src/features/auth/googleIdentity.ts");
const ID = "11111111-1111-4111-8111-111111111111";
const SESSION = "33333333-3333-4333-8333-333333333333";
const EPOCH = "55555555-5555-4555-8555-555555555555";
const slides = [1, 2, 3, 4].map((position) => ({ id: `22222222-2222-4222-8222-${String(position).padStart(12, "0")}`, position, title: `Topic ${position}`, text: "", notes: "", meaning: "" }));
const deck = { id: ID, filename: "talk.pdf", format: "pdf", status: "ready", outline: "", slideCount: 4, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
const wireSession = () => ({ sessionId: SESSION, ticket: "a".repeat(64), ticketExpiresAt: new Date(Date.now() + 30_000).toISOString(), expiresAt: new Date(Date.now() + 300_000).toISOString(), wsPath: `/v1/live-sessions/${SESSION}/stream`, audio: { encoding: "pcm_s16le", sampleRate: 16000, channels: 1 } });
const event = (type, fields = {}) => ({ type, sessionId: SESSION, epoch: EPOCH, generation: 1, version: 1, transcriptSeq: 0, held: false, acceptsAudio: true, isFinal: false, ...fields });
const proposal = (snapshot, action, slideId, confidence = 0.9) => ({ action, slideId, confidence, version: snapshot.version, returnPointId: action === "revisit" ? snapshot.mainSlideId : null });
const pause = () => new Promise((resolve) => setImmediate(resolve));
function deferred() { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; }
async function until(check) { const limit = performance.now() + 1200; while (!check()) { if (performance.now() > limit) throw new Error("Async condition did not occur"); await pause(); } }
class Socket {
  readyState = 0; bufferedAmount = 0; sent = []; closed = false;
  send(data) { this.sent.push(data); }
  close() { this.closed = true; this.readyState = 3; this.onclose?.({ code: 1000 }); }
  serverClose(code, reason) { this.closed = true; this.readyState = 3; this.onclose?.({ code, reason }); }
  open() { this.readyState = 1; this.onopen?.(); }
  emit(value) { this.onmessage?.({ data: JSON.stringify(value) }); }
}
function fixture(t, handler = () => ({ data: deck })) {
  const calls = [], sockets = [];
  const client = axios.create({ adapter: async (config) => {
    calls.push(config); const value = config.url === "/v1/users/auth/logout" ? { data: { signedOut: true } } : await handler(config);
    const response = { status: value?.httpError ?? value?.status ?? 200, statusText: "OK", headers: {}, config, data: value?.httpError ? value.body : value };
    if (value?.httpError) throw new axios.AxiosError("HTTP failed", "ERR_BAD_RESPONSE", config, undefined, response);
    return response;
  } });
  const store = makeStore({ client, socketFactory() { const socket = new Socket(); sockets.push(socket); return socket; } });
  t.after(() => { store.dispatch(logout()); store.dispatch(api.util.resetApiState()); });
  return { store, calls, sockets };
}
function authenticate(store, session = {}) {
  const a = store.getState().auth;
  store.dispatch(sessionEstablished({ generation: a.generation, attempt: a.loginAttempt, accessToken: "test-memory-token", expiresAt: Date.now() + 3600_000, user: { id: ID, firstName: "Test", lastName: "Speaker", createdAt: deck.createdAt, updatedAt: deck.updatedAt }, ...session }));
}
async function readyDeck(store, session) {
  authenticate(store, session); store.dispatch(deckSelected({ id: ID, filename: deck.filename }));
  store.dispatch(snapshotChanged({ snapshot: initialSnapshot(slides), source: "control", at: 0 }));
  await store.dispatch(presentationsApi.util.upsertQueryData("getPresentation", ID, deck));
}
function connectState(store, snapshot, expiresAt) {
  const { ticket: _ticket, ...metadata } = wireSession(); void _ticket;
  if (expiresAt) metadata.expiresAt = expiresAt;
  store.dispatch(liveConnecting({ session: metadata, presentationId: ID }));
  store.dispatch(liveEventReceived({ event: event("ready", { version: snapshot.version, held: snapshot.held, acceptsAudio: !snapshot.held }), at: Date.now() }));
}
function sendEvent(store, type, fields = {}) { store.dispatch(liveEventReceived({ event: event(type, fields), at: Date.now() })); }

// Same encoder imported by the browser worklet, with whole/chunked input compared byte-for-byte.
test("44.1/48k resampling is phase-continuous and emits twenty 50ms frames per second", () => {
  for (const rate of [44100, 48000]) {
    const input = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 1000 * i / rate));
    const whole = new PcmStreamEncoder(rate).process(input);
    const chunked = [], encoder = new PcmStreamEncoder(rate); let cursor = 0;
    for (let n = 0; cursor < input.length; n++) { const length = [128, 63, 511, 7][n % 4]; chunked.push(...encoder.process(input.subarray(cursor, cursor + length))); cursor += length; }
    assert.equal(whole.length, 20); assert.equal(whole.every((frame) => frame.byteLength === 1600), true);
    assert.deepEqual(Buffer.concat(chunked.map((frame) => Buffer.from(frame))), Buffer.concat(whole.map((frame) => Buffer.from(frame))));
    const silence = new PcmStreamEncoder(rate).process(new Float32Array(rate));
    const burst = new Float32Array(rate);
    burst.fill(2, rate / 4, rate / 2);
    const loud = new PcmStreamEncoder(rate).process(burst);
    for (const frames of [silence, loud]) {
      assert.equal(frames.length, 20);
      assert.ok(frames.every((frame) => frame.byteLength === 1600));
    }
    assert.ok(silence.every((frame) => new Uint8Array(frame).every((x) => x === 0)));
    assert.equal(new DataView(loud[6]).getInt16(0, true), 32767);
  }
});
test("PCM is little-endian/clipped, filter rejects aliases and reset discards partial frames", () => {
  assert.deepEqual([-2, -1, 0, 1, 2, NaN, Infinity].map(pcm16), [-32768, -32768, 0, 32767, 32767, 0, 0]);
  const encoder = new PcmStreamEncoder(16000, 16000, 4);
  assert.deepEqual([...new Uint8Array(encoder.process([-1, 1, NaN, 2])[0])], [0, 128, 255, 127, 0, 0, 255, 127]);
  encoder.process([1, 1]); encoder.reset(); assert.equal(new Uint8Array(encoder.process([0, 0, 0, 0])[0]).every((x) => x === 0), true);
  assert.ok(Math.abs(lowpass(48000, 16000).reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const rms = (frequency) => {
    const data = Float32Array.from({ length: 48000 }, (_, i) => 0.5 * Math.sin(2 * Math.PI * frequency * i / 48000));
    const output = Buffer.concat(new PcmStreamEncoder(48000).process(data).map((frame) => Buffer.from(frame)));
    let sum = 0; for (let i = 1280; i < output.length; i += 2) sum += (output.readInt16LE(i) / 32768) ** 2;
    return Math.sqrt(sum / ((output.length - 1280) / 2));
  };
  assert.ok(rms(1000) > 0.3); assert.ok(rms(12000) < rms(1000) / 100);
});
test("navigation preserves main/return/visited rules and rejects ambiguous/ineligible proposals", () => {
  const initial = initialSnapshot([...slides].reverse()); assert.equal(initial.displayedSlideId, slides[0].id); assert.equal(initial.held, true);
  let current = { ...initial, held: false };
  current = manualSlide(current, slides[2].id, slides); // Jumping never marks intervening slides visited.
  assert.deepEqual(current.visitedSlideIds, [slides[0].id, slides[2].id]);
  const revisit = proposalSnapshot(current, proposal(current, "revisit", slides[0].id), slides);
  assert.equal(revisit.mainSlideId, slides[2].id); assert.equal(revisit.returnPointId, slides[2].id);
  const advanced = proposalSnapshot(revisit, proposal(revisit, "advance", slides[3].id), slides);
  assert.equal(advanced.displayedSlideId, slides[3].id); assert.equal(advanced.mainSlideId, slides[3].id); assert.equal(advanced.returnPointId, null);
  assert.deepEqual(advanced.visitedSlideIds, [slides[0].id, slides[2].id, slides[3].id]);
  const skippedEarlier = proposalSnapshot(current, proposal(current, "revisit", slides[1].id), slides);
  assert.equal(skippedEarlier.displayedSlideId, slides[1].id); assert.equal(skippedEarlier.mainSlideId, slides[2].id); assert.equal(skippedEarlier.returnPointId, slides[2].id);
  const returned = proposalSnapshot(revisit, proposal(revisit, "return", slides[2].id), slides);
  assert.equal(returned.returnPointId, null); assert.equal(returned.version, revisit.version + 1);
  for (const p of [proposal(current, "revisit", "foreign"), proposal(current, "advance", slides[3].id, 0.79), proposal(current, "advance", slides[3].id, NaN), proposal(current, "advance", slides[3].id, Infinity), proposal(current, "advance", slides[3].id, 1.1), { ...proposal(current, "advance", slides[3].id), version: 0 }, proposal(current, "stay", slides[2].id), proposal(current, "execute", slides[3].id)]) assert.equal(proposalSnapshot(current, p, slides), current);
  const held = { ...current, held: true }; assert.equal(proposalSnapshot(held, proposal(held, "advance", slides[3].id), slides), held);
  assert.equal(manualSlide(current, "unknown", slides), current);
});
test("state bridge applies a confident spoken final topic from slide one and preserves skipped-slide return state", async (t) => {
  // Keep this five-slide speech fixture local; media/asset tests use the four-slide deck above.
  const deckSlides = [...slides, { ...slides[3], id: "22222222-2222-4222-8222-000000000005", position: 5, title: "Rollout: four weeks to a smarter campus" }];
  const { store } = fixture(t); authenticate(store); store.dispatch(deckSelected({ id: ID, filename: deck.filename }));
  await store.dispatch(presentationsApi.util.upsertQueryData("getPresentation", ID, { ...deck, slideCount: 5 }));
  let now = Date.now(); t.mock.method(Date, "now", () => now);
  let snapshot = { ...initialSnapshot(deckSlides), held: false };
  store.dispatch(snapshotChanged({ snapshot, source: "control", at: 0 }));
  connectState(store, snapshot); store.dispatch(micChanged({ status: "listening" }));
  const sent = []; store.resources.setLive({ close() {}, sendPcm() {}, updateSnapshot(value) { sent.push(value); } });
  const bridge = new StateBridge(store); bridge.setSlides(deckSlides); bridge.attach(); t.after(() => bridge.detach());
  sendEvent(store, "transcript", { text: "four weeks to a smarter campus", isFinal: true, transcriptSeq: 1 });
  sendEvent(store, "proposal", { transcriptSeq: 1, proposal: proposal(snapshot, "advance", deckSlides[4].id, 0.95) });
  snapshot = store.getState().workspace.snapshot;
  assert.equal(snapshot.displayedSlideId, deckSlides[4].id); assert.equal(snapshot.mainSlideId, deckSlides[4].id);
  assert.equal(snapshot.version, 2); assert.equal(snapshot.returnPointId, null);
  assert.deepEqual(snapshot.visitedSlideIds, [deckSlides[0].id, deckSlides[4].id]);
  assert.equal(sent[0].displayedSlideId, deckSlides[4].id);
  sendEvent(store, "ready", { version: 2, generation: 2 });
  sendEvent(store, "proposal", { version: 2, generation: 2, transcriptSeq: 2, proposal: proposal(snapshot, "revisit", deckSlides[1].id) });
  assert.equal(store.getState().workspace.snapshot.version, 2); // Auto cooldown still wins.
  now += 1600;
  sendEvent(store, "proposal", { version: 2, generation: 2, transcriptSeq: 3, proposal: proposal(snapshot, "revisit", deckSlides[1].id) });
  snapshot = store.getState().workspace.snapshot;
  assert.equal(snapshot.displayedSlideId, deckSlides[1].id); assert.equal(snapshot.mainSlideId, deckSlides[4].id); assert.equal(snapshot.returnPointId, deckSlides[4].id);
  assert.deepEqual(snapshot.visitedSlideIds, [deckSlides[0].id, deckSlides[4].id, deckSlides[1].id]);
  sendEvent(store, "ready", { version: 3, generation: 3 }); now += 1600;
  sendEvent(store, "proposal", { version: 3, generation: 3, transcriptSeq: 4, proposal: proposal(snapshot, "revisit", deckSlides[3].id) });
  snapshot = store.getState().workspace.snapshot;
  assert.equal(snapshot.displayedSlideId, deckSlides[3].id); assert.equal(snapshot.mainSlideId, deckSlides[4].id); assert.equal(snapshot.returnPointId, deckSlides[4].id);
  sendEvent(store, "ready", { version: 4, generation: 4 }); now += 1600;
  sendEvent(store, "proposal", { version: 4, generation: 4, transcriptSeq: 5, proposal: proposal(snapshot, "return", deckSlides[4].id) });
  snapshot = store.getState().workspace.snapshot;
  assert.equal(snapshot.displayedSlideId, deckSlides[4].id); assert.equal(snapshot.returnPointId, null); assert.equal(snapshot.version, 5);
  sendEvent(store, "ready", { version: 5, generation: 5 });
  snapshot = { ...snapshot, held: true, version: 6 };
  store.dispatch(snapshotChanged({ snapshot, source: "control", at: now }));
  sendEvent(store, "ready", { version: 6, generation: 6, held: true, acceptsAudio: false }); now += 1600;
  sendEvent(store, "proposal", { version: 6, generation: 6, held: true, acceptsAudio: false, transcriptSeq: 6, proposal: proposal(snapshot, "revisit", deckSlides[0].id) });
  assert.equal(store.getState().workspace.snapshot.version, 6);
  snapshot = { ...snapshot, held: false, version: 7 };
  store.dispatch(snapshotChanged({ snapshot, source: "control", at: now }));
  sendEvent(store, "ready", { version: 7, generation: 7 }); now += 1600;
  sendEvent(store, "proposal", { version: 7, generation: 7, transcriptSeq: 7, proposal: { ...proposal(snapshot, "revisit", deckSlides[0].id), version: 6 } });
  assert.equal(store.getState().workspace.snapshot.version, 7); // Stale proposal cannot move the current state.
});
test("state bridge coalesces rapid navigation, fences cooldown/manual precedence and catches a closed socket", async (t) => {
  const { store } = fixture(t); await readyDeck(store);
  let snapshot = { ...initialSnapshot(slides), held: false }; store.dispatch(snapshotChanged({ snapshot, source: "control", at: 0 }));
  connectState(store, snapshot); store.dispatch(micChanged({ status: "listening" }));
  const sent = []; store.resources.setLive({ close() {}, sendPcm() {}, updateSnapshot(value) { sent.push(value); } });
  const bridge = new StateBridge(store); bridge.setSlides(slides); bridge.attach(); t.after(() => bridge.detach());
  for (const target of [slides[1], slides[2], slides[3]]) { snapshot = manualSlide(snapshot, target.id, slides); store.dispatch(snapshotChanged({ snapshot, source: "manual", at: Date.now() })); }
  assert.deepEqual(sent.map((s) => s.version), [2]); // Busy server: retain only newest full snapshot.
  sendEvent(store, "ready", { version: 2, generation: 2 });
  assert.deepEqual(sent.map((s) => s.version), [2, 4]);
  sendEvent(store, "ready", { version: 4, generation: 3 });
  sendEvent(store, "proposal", { version: 4, generation: 3, transcriptSeq: 1, proposal: proposal(snapshot, "revisit", slides[0].id) });
  assert.equal(store.getState().workspace.snapshot.version, 4); assert.equal(store.getState().workspace.handledSequence, 1);
  const base = Date.now(); t.mock.method(Date, "now", () => base + 2000);
  sendEvent(store, "transcript", { version: 4, generation: 3, transcriptSeq: 20, text: "newer speech" });
  sendEvent(store, "proposal", { version: 4, generation: 3, transcriptSeq: 2, proposal: proposal(snapshot, "revisit", slides[0].id) });
  assert.equal(store.getState().workspace.snapshot.displayedSlideId, slides[0].id); // Published seq may trail transcript seq.
  sendEvent(store, "ready", { version: 5, generation: 4 });
  sendEvent(store, "proposal", { version: 5, generation: 4, transcriptSeq: 3, proposal: proposal(store.getState().workspace.snapshot, "return", slides[3].id) });
  assert.equal(store.getState().workspace.snapshot.version, 5); // The change below cancels this pending move.
  store.resources.setLive({ close() {}, sendPcm() {}, updateSnapshot() { throw new Error("Closing"); } });
  assert.doesNotThrow(() => store.dispatch(snapshotChanged({ snapshot: { ...store.getState().workspace.snapshot, held: true, version: 6 }, source: "manual", at: Date.now() })));
  assert.equal(store.getState().workspace.mic.status, "error"); assert.equal(store.resources.live, undefined);
});
function cooldownFixture(t, source = "auto", expiresAt) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
  const { store } = fixture(t);
  authenticate(store);
  store.dispatch(deckSelected({ id: ID, filename: deck.filename }));
  const snapshot = { ...initialSnapshot(slides), held: false };
  store.dispatch(snapshotChanged({ snapshot, source, at: Date.now() }));
  connectState(store, snapshot, expiresAt);
  store.dispatch(micChanged({ status: "listening" }));
  const sent = [];
  store.resources.setLive({ close() {}, sendPcm() {}, updateSnapshot(value) { sent.push(value); } });
  const bridge = new StateBridge(store);
  bridge.setSlides(slides);
  bridge.attach();
  t.after(() => bridge.detach());
  const propose = (seq, index) => sendEvent(store, "proposal", {
    transcriptSeq: seq, proposal: proposal(snapshot, index ? "advance" : "stay", slides[index].id),
  });
  propose(1, 1);
  return { store, snapshot, bridge, sent, propose };
}

for (const source of ["auto", "manual"]) {
  test("the latest valid proposal follows the " + source + " cooldown once", (t) => {
    const { store, sent, propose } = cooldownFixture(t, source);
    t.mock.timers.tick(800);
    propose(2, 2);
    sendEvent(store, "transcript", { transcriptSeq: 3, text: "more speech", isFinal: true });
    t.mock.timers.tick(699);
    assert.equal(sent.length, 0);
    t.mock.timers.tick(1);
    assert.deepEqual(sent.map((s) => s.displayedSlideId), [slides[2].id]);
    assert.equal(store.getState().workspace.snapshot.version, 2);
    t.mock.timers.tick(2000);
    assert.equal(sent.length, 1);
  });
}

test("a delayed slide cannot outlive the live session", (t) => {
  const { sent } = cooldownFixture(t, "auto", new Date(Date.now() + 1000).toISOString());
  t.mock.timers.tick(1500);
  assert.equal(sent.length, 0);
});

for (const [reason, cancel] of Object.entries({
  stay: ({ propose }) => propose(2, 0),
  manual: ({ store, snapshot }) => store.dispatch(snapshotChanged({
    snapshot: manualSlide(snapshot, slides[3].id, slides), source: "manual", at: Date.now(),
  })),
  hold: ({ store }) => sendEvent(store, "stateAck", { held: true, acceptsAudio: false }),
  generation: ({ store }) => sendEvent(store, "ready", { generation: 2 }),
  error: ({ store }) => sendEvent(store, "error", { message: "Matching unavailable" }),
  stop: ({ store }) => sendEvent(store, "ended", { acceptsAudio: false }),
  detach: ({ bridge }) => bridge.detach(),
  overdue: ({ t }) => t.mock.timers.setTime(Date.now() + 5000),
})) {
  test("a delayed slide cannot override " + reason, (t) => {
    const f = cooldownFixture(t);
    cancel({ ...f, t });
    t.mock.timers.tick(2000);
    assert.equal(f.store.getState().workspace.snapshot.displayedSlideId, slides[reason === "manual" ? 3 : 0].id);
    assert.equal(f.sent.length, reason === "manual" ? 1 : 0);
  });
}

test("an out-of-order jump loads the displayed slide ahead of queued images", async (t) => {
  const pending = [];
  const { store, calls } = fixture(t, () => {
    const request = deferred();
    pending.push(request);
    return request.promise;
  });
  await readyDeck(store);
  const deckSlides = [...slides, { ...slides[0], id: SESSION, position: 5 }];
  const owner = new SlideAssets(store);
  owner.attach();
  t.after(() => owner.detach());
  owner.load(ID, deckSlides, store.getState().workspace.deckIntent);
  await until(() => pending.length === 3);
  const snapshot = manualSlide(store.getState().workspace.snapshot, SESSION, deckSlides);
  store.dispatch(snapshotChanged({ snapshot, source: "manual", at: 0 }));
  const image = new Blob(["slide"], { type: "image/png" });
  pending[0].resolve(image);
  await until(() => pending.length === 4);
  assert.equal(calls[3].url, `/v1/presentations/${ID}/slides/${SESSION}/image`);
  pending[3].resolve(image);
  await until(() => pending.length === 5);
  assert.equal(calls[4].url, `/v1/presentations/${ID}/slides/${slides[3].id}/image`);
  for (const request of pending) request.resolve(image);
  await until(() => deckSlides.every(({ id }) => store.getState().workspace.images[id]?.status === "ready"));
});

test("central slide owner bounds concurrency, cancels stale assets and protects replacement URLs", async (t) => {
  const pending = []; const { store } = fixture(t, () => { const d = deferred(); pending.push(d); return d.promise; }); await readyDeck(store);
  const owner = new SlideAssets(store); owner.attach(); t.after(() => owner.detach());
  const intent = store.getState().workspace.deckIntent;
  owner.load(ID, slides, intent); await until(() => pending.length === 3); assert.equal(pending.length, 3);
  owner.clear(); for (const d of pending) d.resolve(new Blob(["old"], { type: "image/png" })); await pause(); await pause();
  assert.deepEqual(store.getState().assets.byKey, {});
  owner.load(ID, [slides[0]], intent); await until(() => pending.length === 4); pending[3].resolve(new Blob(["first"], { type: "image/png" }));
  await until(() => store.getState().workspace.images[slides[0].id]?.status === "ready");
  const key = `/v1/presentations/${ID}/slides/${slides[0].id}/image`; const old = store.getState().assets.byKey[key].url;
  owner.retry(ID, slides[0].id, intent); await until(() => pending.length === 5); pending[4].resolve(new Blob(["second"], { type: "image/png" }));
  await until(() => store.getState().assets.byKey[key]?.url !== old && !!store.getState().assets.byKey[key]);
  const latest = store.getState().assets.byKey[key].url;
  await store.dispatch(releaseAsset({ key, url: old })); assert.equal(store.getState().assets.byKey[key].url, latest); assert.ok(resolveObjectURL(latest));
  owner.decodeFailed(slides[0].id, old); assert.equal(store.getState().assets.byKey[key].url, latest);
  owner.clear(); assert.equal(resolveObjectURL(latest), undefined);
});
test("Workspace replaces its controller on Fast Refresh without resetting the deck or starting capture", async (t) => {
  const deckSlides = [...slides, { ...slides[3], id: "22222222-2222-4222-8222-000000000005", position: 5, title: "Rollout: four weeks to a smarter campus" }];
  const readyPresentation = { ...deck, slideCount: 5 };
  const pendingImages = []; let completeImages = false;
  const f = fixture(t, (config) => {
    if (config.url.endsWith("/live-sessions")) return { data: wireSession() };
    if (completeImages) return new Blob(["slide"], { type: "image/png" });
    const image = deferred(); pendingImages.push(image); return image.promise;
  });
  authenticate(f.store); f.store.dispatch(deckSelected({ id: ID, filename: deck.filename }));
  const originalSnapshot = { ...initialSnapshot(deckSlides), version: 7 };
  f.store.dispatch(snapshotChanged({ snapshot: originalSnapshot, source: "control", at: 0 }));
  await f.store.dispatch(presentationsApi.util.upsertQueryData("getPresentation", ID, readyPresentation));
  const savedAuth = f.store.getState().auth, savedDeck = f.store.getState().workspace.deck;
  const react = load("react"), hooks = load("../src/store/hooks.ts");
  const queries = load("../src/features/presentations/presentationsApi.ts");
  const controllers = load("../src/features/workspace/WorkspaceController.ts");
  const originals = { useState: react.useState, useMemo: react.useMemo, useEffect: react.useEffect, selector: hooks.useAppSelector, store: hooks.useAppStore, metadata: queries.useGetPresentationQuery, slides: queries.useGetPresentationSlidesQuery, controller: controllers.WorkspaceController, css: load.extensions[".css"] };
  const slots = []; let cursor = 0, refreshing = false, effects = [], querySlides = deckSlides;
  const changed = (previous, next) => !previous || previous.length !== next.length || next.some((value, index) => value !== previous[index]);
  react.useState = (create) => {
    const index = cursor++;
    if (!slots[index]) slots[index] = { value: typeof create === "function" ? create() : create };
    return [slots[index].value, (value) => { slots[index].value = value; }];
  };
  react.useMemo = (create, deps) => {
    const index = cursor++;
    if (refreshing || changed(slots[index]?.deps, deps)) slots[index] = { value: create(), deps };
    return slots[index].value;
  };
  react.useEffect = (create, deps) => {
    const index = cursor++;
    if (refreshing || changed(slots[index]?.deps, deps)) effects.push({ index, create, deps });
  };
  hooks.useAppStore = () => f.store; hooks.useAppSelector = (select) => select(f.store.getState());
  queries.useGetPresentationQuery = () => ({ currentData: readyPresentation, isFetching: false });
  queries.useGetPresentationSlidesQuery = () => ({ currentData: querySlides, isFetching: false });
  load.extensions[".css"] = () => {};
  const lifecycle = [], constructed = [];
  const controllerClass = (revision) => class extends WorkspaceController {
    constructor(store) { super(store); this.revision = revision; constructed.push(this); }
    attach() { lifecycle.push(`${revision}:attach`); super.attach(); }
    detach() { lifecycle.push(`${revision}:detach`); super.detach(); }
  };
  controllers.WorkspaceController = controllerClass("before");
  const captureStart = t.mock.method(CaptureController.prototype, "start", async () => { throw new Error("Capture requires an explicit user action"); });
  const workspacePath = load.resolve("../src/features/workspace/Workspace.tsx");
  const googlePath = load.resolve("../src/features/auth/GoogleSignIn.tsx"), previousGoogle = load.cache[googlePath];
  delete load.cache[workspacePath];
  const { Workspace } = load(workspacePath);
  const { SlideStage } = load("../src/features/workspace/SlideStage.tsx");
  t.after(() => {
    for (const slot of slots) slot?.cleanup?.();
    Object.assign(react, { useState: originals.useState, useMemo: originals.useMemo, useEffect: originals.useEffect });
    hooks.useAppSelector = originals.selector; hooks.useAppStore = originals.store;
    queries.useGetPresentationQuery = originals.metadata; queries.useGetPresentationSlidesQuery = originals.slides;
    controllers.WorkspaceController = originals.controller;
    if (originals.css) load.extensions[".css"] = originals.css; else delete load.extensions[".css"];
    delete load.cache[workspacePath];
    if (previousGoogle) load.cache[googlePath] = previousGoogle; else delete load.cache[googlePath];
  });
  const find = (node, match) => {
    if (!node || typeof node !== "object") return undefined;
    if (match(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) { const found = find(child, match); if (found) return found; }
  };
  const render = (refresh = false) => {
    cursor = 0; effects = []; refreshing = refresh;
    const tree = Workspace(); refreshing = false;
    // React refresh retains state slots, invalidates memo/effect dependencies, and cleans up first.
    for (const effect of effects) slots[effect.index]?.cleanup?.();
    for (const effect of effects) slots[effect.index] = { deps: effect.deps, cleanup: effect.create() };
    return find(tree, (node) => node.type === SlideStage);
  };
  let stage = render(); const before = stage.props.controller;
  assert.equal(render().props.controller, before); assert.equal(constructed.length, 1);
  assert.deepEqual(lifecycle, ["before:attach"]);
  controllers.WorkspaceController = controllerClass("after");
  stage = render(true); const after = stage.props.controller;
  assert.notEqual(after, before); assert.equal(after.revision, "after");
  assert.deepEqual(lifecycle, ["before:attach", "before:detach", "after:attach"]);
  assert.equal(render().props.controller, after); assert.equal(constructed.length, 2);
  assert.equal(f.store.getState().auth, savedAuth); assert.deepEqual(f.store.getState().workspace.deck, savedDeck);
  assert.deepEqual(f.store.getState().workspace.snapshot, originalSnapshot);
  assert.equal(captureStart.mock.callCount(), 0); assert.equal(f.sockets.length, 0);

  // Feed a valid proposal through the real socket client, reducers, bridge and rendered viewer.
  const { connectLiveSession } = load("../src/features/live/liveThunks.ts");
  const snapshot = { ...f.store.getState().workspace.snapshot, held: false, version: 8 };
  f.store.dispatch(snapshotChanged({ snapshot, source: "control", at: 0 }));
  const connection = f.store.dispatch(connectLiveSession({ presentationId: ID, snapshot }));
  const socket = await finishReady(f, connection); f.store.dispatch(micChanged({ status: "listening" }));
  socket.emit(event("transcript", { version: 8, text: "four weeks to a smarter campus", transcriptSeq: 1, isFinal: true }));
  socket.emit(event("proposal", { version: 8, transcriptSeq: 1, proposal: proposal(snapshot, "advance", deckSlides[4].id) }));
  let current = f.store.getState().workspace.snapshot;
  assert.equal(current.displayedSlideId, deckSlides[4].id); assert.equal(current.mainSlideId, deckSlides[4].id);
  assert.deepEqual(current.visitedSlideIds, [deckSlides[0].id, deckSlides[4].id]); assert.equal(current.version, 9);
  const stateMessage = JSON.parse(socket.sent.at(-1)); assert.equal(stateMessage.type, "state"); assert.equal(stateMessage.snapshot.displayedSlideId, deckSlides[4].id);
  socket.emit(event("stateAck", { version: 9, generation: 2, acceptsAudio: false }));
  socket.emit(event("ready", { version: 9, generation: 2 }));
  assert.equal(f.store.getState().live.status, "ready"); assert.equal(f.store.getState().live.version, 9);
  assert.equal(f.store.getState().live.segments.at(-1).text, "four weeks to a smarter campus");
  completeImages = true; for (const image of pendingImages) image.resolve(new Blob(["slide"], { type: "image/png" }));
  await until(() => deckSlides.every((slide) => f.store.getState().workspace.images[slide.id]?.status === "ready"));
  for (let index = 0; index < 3; index++) {
    querySlides = deckSlides.map((slide) => ({ ...slide })); stage = render();
    assert.equal(stage.props.controller, after); assert.equal(f.store.getState().workspace.snapshot.displayedSlideId, deckSlides[4].id);
    const view = SlideStage(stage.props);
    assert.equal(find(view, (node) => node.props?.className === "slide-count").props.children, "5 / 5");
    assert.equal(find(view, (node) => node.props?.id === "stage-title").props.children, deckSlides[4].title);
  }
  assert.equal(captureStart.mock.callCount(), 0); assert.equal(f.store.getState().auth, savedAuth);
});

test("cancelled late upload cannot select a deck and stale deck slides cannot initialize navigation", async (t) => {
  const upload = deferred(); const { store } = fixture(t, () => upload.promise); authenticate(store);
  const controller = new WorkspaceController(store); controller.attach(); t.after(() => controller.detach());
  const task = controller.upload(new File(["pdf"], "deck.pdf", { type: "application/pdf" }));
  controller.cancelUpload(); upload.resolve({ data: deck }); await task;
  assert.equal(store.getState().workspace.deck, null); assert.equal(store.getState().workspace.upload.status, "idle");
  store.dispatch(deckSelected({ id: ID, filename: deck.filename })); controller.setSlides(ID, slides, store.getState().workspace.deckIntent - 1);
  assert.equal(store.getState().workspace.snapshot, null);
});

class FakeContext {
  state = "suspended"; sampleRate = 48000; currentTime = 1; destination = {}; sources = 0; closed = false;
  audioWorklet = { addModule: async () => {} };
  resume() { this.state = "running"; return Promise.resolve(); }
  close() { this.closed = true; this.state = "closed"; return Promise.resolve(); }
  createMediaStreamSource() { this.sources++; return { connect() {}, disconnect() {} }; }
  createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
}
function stream() { const track = { enabled: true, stopped: 0, onended: null, stop() { this.stopped++; } }; return { track, getTracks: () => [track] }; }
function capture(t, f, media) {
  const contexts = [], nodes = [];
  const controller = new CaptureController(f.store, {
    context() { const value = new FakeContext(); contexts.push(value); return value; }, media,
    worklet() { const value = { port: { onmessage: null, messages: [], postMessage(message) { this.messages.push(message); } }, onprocessorerror: null, connect() {}, disconnect() {} }; nodes.push(value); return value; },
  });
  controller.attach(); t.after(() => controller.detach()); return { controller, contexts, nodes };
}
async function finishReady(f, operation) {
  await until(() => f.sockets.length && f.sockets.at(-1).onopen); const socket = f.sockets.at(-1); socket.open();
  const auth = JSON.parse(socket.sent[0]); socket.emit(event("ready", { version: auth.snapshot.version })); await operation; return socket;
}
test("slow first permission happens before provider connection; muted tracks enable only after readiness", async (t) => {
  const permission = deferred(); const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
  const c = capture(t, f, () => permission.promise); const operation = c.controller.start(); await pause();
  assert.equal(f.calls.filter((call) => call.url !== "/v1/users/auth/logout").length, 0); assert.equal(f.store.getState().workspace.mic.status, "permission");
  const tracks = stream(); permission.resolve(tracks);
  await until(() => f.sockets.length === 1); assert.equal(tracks.track.enabled, false); assert.equal(c.contexts[0].sources, 0);
  const socket = await finishReady(f, operation); assert.equal(tracks.track.enabled, true); assert.equal(f.store.getState().workspace.mic.status, "listening");
  const node = c.nodes[0]; const revision = node.port.messages.at(-1).revision;
  node.port.onmessage({ data: { type: "pcm", revision, time: 1, buffer: new ArrayBuffer(640) } });
  assert.equal(socket.sent.filter((value) => value instanceof ArrayBuffer).length, 1);
  node.port.onmessage({ data: { type: "pcm", revision: "obsolete", time: 1, buffer: new ArrayBuffer(640) } });
  node.port.onmessage({ data: { type: "pcm", revision, time: 0, buffer: new ArrayBuffer(640) } });
  assert.equal(socket.sent.filter((value) => value instanceof ArrayBuffer).length, 1);
  sendEvent(f.store, "error", { version: f.store.getState().workspace.snapshot.version, code: "matching_unavailable", message: "Matching will retry", acceptsAudio: true });
  assert.equal(tracks.track.stopped, 0); assert.equal(f.store.getState().workspace.mic.status, "listening");
  const bridge = new StateBridge(f.store);
  bridge.attach();
  t.after(() => bridge.detach());
  const current = f.store.getState().workspace.snapshot;
  const version = current.version + 1;
  f.store.dispatch(snapshotChanged({ snapshot: { ...current, version }, source: "manual", at: Date.now() }));
  assert.equal(JSON.parse(socket.sent.at(-1)).type, "state");
  const speak = () => node.port.onmessage({ data: { type: "pcm", revision, time: 1, buffer: new ArrayBuffer(640) } });
  speak();
  socket.emit(event("stateAck", { version, generation: 2, acceptsAudio: false }));
  speak();
  socket.emit(event("ready", { version, generation: 2 }));
  speak();
  assert.equal(node.port.messages.at(-1).revision, revision);
  assert.equal(socket.sent.filter((value) => value instanceof ArrayBuffer).length, 4);
  c.controller.hold(); assert.equal(tracks.track.stopped, 1); assert.equal(c.contexts[0].closed, true); assert.equal(f.store.getState().workspace.snapshot.held, true);
});
test("the current capture keeps sending PCM after a renewable access token expires", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() }));
  const expiresAt = Date.now() + 500;
  await readyDeck(f.store, { browserSessionId: ID, expiresAt });
  const tracks = stream();
  const c = capture(t, f, () => Promise.resolve(tracks));
  const socket = await finishReady(f, c.controller.start());
  const node = c.nodes[0];
  const revision = node.port.messages.at(-1).revision;

  t.mock.method(Date, "now", () => expiresAt + 1);
  node.port.onmessage({ data: { type: "pcm", revision, time: 1, buffer: new ArrayBuffer(640) } });
  assert.equal(socket.sent.filter((value) => value instanceof ArrayBuffer).length, 1);
  assert.equal(tracks.track.stopped, 0);
  assert.equal(f.store.getState().workspace.mic.status, "listening");
});

test("Stop/logout/absolute expiry while permission is pending stop late tracks without graph/provider", async (t) => {
  for (const reason of ["stop", "logout", "expiry"]) {
    const permission = deferred(); const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
    const c = capture(t, f, () => permission.promise); const operation = c.controller.start(); await pause();
    if (reason === "stop") c.controller.stop();
    if (reason === "logout") f.store.dispatch(logout());
    if (reason === "expiry") t.mock.method(Date, "now", () => f.store.getState().auth.expiresAt + 1);
    const tracks = stream(); permission.resolve(tracks); await operation;
    assert.equal(tracks.track.stopped, 1, reason); assert.equal(c.contexts[0].sources, 0); assert.equal(c.contexts[0].closed, true); assert.equal(f.calls.filter((call) => call.url !== "/v1/users/auth/logout").length, 0);
    t.mock.restoreAll();
  }
});
test("a muted or disconnected mic shows the right notice before opening a live session", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() }));
  await readyDeck(f.store);
  let current;
  const c = capture(t, f, async () => current);
  for (const [initial, expected] of [
    [{ muted: true }, "muted"], [{ enabled: false }, "muted"], [{ readyState: "ended" }, "unavailable"],
  ]) {
    current = stream();
    Object.assign(current.track, initial);
    await c.controller.start();
    assert.equal(f.store.getState().workspace.mic.issue, expected);
    assert.equal(current.track.stopped, 1);
    assert.equal(f.sockets.length, 0);
    f.store.dispatch(micNoticeDismissed());
    assert.equal(f.store.getState().workspace.mic.issue, undefined);
  }
  assert.equal(f.calls.filter((call) => call.url !== "/v1/users/auth/logout").length, 0);
});

test("a live mute pauses capture and old mute events cannot reopen a dismissed notice", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() }));
  await readyDeck(f.store);
  const { track, getTracks } = stream();
  const c = capture(t, f, async () => ({ getTracks }));
  await finishReady(f, c.controller.start());
  const mute = track.onmute;
  mute();
  assert.equal(f.store.getState().workspace.mic.status, "held");
  assert.equal(f.store.getState().workspace.mic.issue, "muted");
  assert.equal(track.stopped, 1);
  assert.equal(track.onmute, null);
  f.store.dispatch(micNoticeDismissed());
  mute();
  assert.equal(f.store.getState().workspace.mic.issue, undefined);
});

test("denied permission never opens provider and old worklet error cannot stop a later capture", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
  let denied = true; const streams = [];
  const c = capture(t, f, () => { if (denied) return Promise.reject(new DOMException("Denied", "NotAllowedError")); const s = stream(); streams.push(s); return Promise.resolve(s); });
  await c.controller.start(); assert.equal(f.calls.filter((call) => call.url !== "/v1/users/auth/logout").length, 0); assert.equal(f.store.getState().workspace.mic.status, "error");
  assert.equal(f.store.getState().workspace.mic.issue, "blocked");
  denied = false; const first = c.controller.start(); const firstSocket = await finishReady(f, first);
  assert.equal(f.store.getState().workspace.mic.issue, undefined);
  const lateClose = firstSocket.onclose;
  const oldHandler = c.nodes[0].onprocessorerror; c.controller.stop(); assert.equal(c.nodes[0].onprocessorerror, null);
  firstSocket.serverClose(1000, "session stopped");
  await until(() => f.store.getState().live.status === "ended");
  const second = c.controller.start(); await until(() => f.sockets.length === 2); const socket = await finishReady(f, second);
  oldHandler(); assert.equal(streams[1].track.stopped, 0); assert.equal(f.store.getState().workspace.mic.status, "listening");
  lateClose({ code: 1011, reason: "transcription unavailable" });
  assert.equal(f.store.getState().live.error, null);
  const node = c.nodes.at(-1);
  socket.readyState = 2;
  node.port.onmessage({ data: {
    type: "pcm", revision: node.port.messages.at(-1).revision, time: 1, buffer: new ArrayBuffer(640),
  } });
  assert.equal(streams[1].track.stopped, 0);
  assert.equal(socket.sent.length, 1);
  socket.emit(event("ended", { version: f.store.getState().workspace.snapshot.version, acceptsAudio: false }));
  assert.equal(streams[1].track.stopped, 1); assert.equal(c.contexts.at(-1).closed, true);
  assert.equal(f.store.getState().workspace.snapshot.held, true);
  assert.equal(socket.closed, false);
  socket.serverClose(1008, "audio rate exceeded");
  assert.equal(f.store.resources.live, undefined);
  assert.match(f.store.getState().live.error, /The server received audio too quickly/);
});
for (const outcome of ["complete", "provider error", "logout"]) {
  test(`explicit Stop drains before Finish and respects ${outcome}`, async (t) => {
    const f = fixture(t, (config) => config.url.endsWith("/finish")
      ? { status: 204 } : { data: { ...wireSession(), transcriptId: SESSION } });
    await readyDeck(f.store);
    const tracks = stream();
    const c = capture(t, f, () => Promise.resolve(tracks));
    const socket = await finishReady(f, c.controller.start());
    const version = f.store.getState().workspace.snapshot.version;
    const finishes = () => f.calls.filter((call) => call.url.endsWith("/finish"));

    c.controller.stop();
    assert.equal(tracks.track.stopped, 1);
    assert.equal(f.store.getState().live.status, "stopping");
    assert.deepEqual(socket.sent.slice(1).map((data) => JSON.parse(data)), [{ type: "stop" }]);
    await pause();
    assert.equal(finishes().length, 0);
    if (outcome === "logout") {
      await f.store.dispatch(logout());
      await pause();
      assert.equal(socket.closed, true);
      assert.equal(finishes().length, 0);
      return;
    }

    socket.emit(event("transcript", {
      version, acceptsAudio: false, isFinal: true, transcriptSeq: 1, text: "The last phrase.",
    }));
    assert.equal(f.store.getState().live.segments.at(-1).text, "The last phrase.");
    if (outcome === "provider error") {
      socket.emit(event("error", { version, acceptsAudio: false, code: "transcript_save_failed" }));
    }
    socket.emit(event("ended", { version, acceptsAudio: false }));
    await pause();
    assert.equal(socket.closed, false);
    assert.equal(f.store.getState().live.status, "stopping");
    assert.equal(finishes().length, 0);
    await c.controller.start();
    assert.equal(f.sockets.length, 1);
    socket.serverClose(outcome === "complete" ? 1000 : 1011, "session stopped");
    await until(() => finishes().length === 1);
    assert.equal(f.store.getState().live.transcriptId, null);
    assert.equal(f.store.getState().live.status, outcome === "complete" ? "ended" : "error");
  });
}

test("a terminal speech provider error stops the microphone and preserves the reason", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
  const tracks = stream(); const c = capture(t, f, () => Promise.resolve(tracks));
  const operation = c.controller.start(); const socket = await finishReady(f, operation);
  socket.emit(event("error", {
    version: f.store.getState().workspace.snapshot.version,
    code: "transcription_unavailable",
    message: "provider detail",
    acceptsAudio: false,
  }));
  assert.equal(tracks.track.stopped, 1);
  assert.equal(f.store.resources.live, undefined);
  assert.equal(f.store.getState().workspace.mic.error, "Speech recognition is unavailable. Resume following to try again.");
  assert.equal(f.store.getState().workspace.snapshot.held, true);
});
test("capture survives a short audio backlog and reports sustained congestion after cleanup", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
  const tracks = stream(); const c = capture(t, f, () => Promise.resolve(tracks));
  const operation = c.controller.start(); const socket = await finishReady(f, operation);
  const node = c.nodes[0];
  const sendAudio = (sample) => node.port.onmessage({ data: {
    type: "pcm", revision: node.port.messages.at(-1).revision, time: 1,
    buffer: new Uint8Array(1600).fill(sample).buffer,
  } });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  socket.bufferedAmount = 6400;
  for (; now <= 1500; now += 50) {
    sendAudio(1);
    assert.equal(f.store.getState().workspace.mic.status, "listening");
  }
  assert.equal(tracks.track.stopped, 0);
  socket.bufferedAmount = 0;
  sendAudio(2);
  const audio = socket.sent.filter((value) => value instanceof ArrayBuffer);
  assert.equal(audio.length, 1);
  assert.deepEqual(new Uint8Array(audio[0]), new Uint8Array(1600).fill(2));

  socket.bufferedAmount = 6400;
  sendAudio(3);
  now += 2000;
  sendAudio(3);
  assert.equal(tracks.track.stopped, 1);
  assert.equal(f.store.resources.live, undefined);
  assert.match(f.store.getState().workspace.mic.error, /could not keep up with the audio/);
});
test("hiding the presenter tab stops capture and waits for explicit resume", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
  const tracks = stream(); const c = capture(t, f, () => Promise.resolve(tracks));
  const document = Object.assign(new EventTarget(), { hidden: false });
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: document, configurable: true });
  const workspace = new WorkspaceController(f.store);
  workspace.capture = c.controller;
  workspace.attach();
  t.after(() => {
    workspace.detach();
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument);
    else delete globalThis.document;
  });
  const operation = workspace.capture.start(); const socket = await finishReady(f, operation);

  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(tracks.track.stopped, 1);
  assert.equal(socket.closed, true);
  assert.equal(f.store.getState().workspace.mic.status, "held");

  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.sockets.length, 1);
  assert.equal(f.store.getState().workspace.snapshot.held, true);
});
test("terminal cleanup clears expired auth immediately even when its timer is delayed", async (t) => {
  const f = fixture(t, () => ({ data: wireSession() })); await readyDeck(f.store);
  const tracks = stream(); const c = capture(t, f, () => Promise.resolve(tracks));
  const operation = c.controller.start(); await finishReady(f, operation);
  const expiry = f.store.getState().auth.expiresAt;
  t.mock.method(Date, "now", () => expiry + 1);
  f.sockets[0].emit(event("ended", { version: f.store.getState().workspace.snapshot.version, acceptsAudio: false }));
  assert.equal(tracks.track.stopped, 1); assert.equal(c.contexts[0].closed, true);
  assert.equal(f.store.getState().auth.accessToken, null);
  assert.equal(f.store.getState().workspace.mic.status, "off");
});
test("GSI broker initializes once and consumes only the active one-use owner nonce", async () => {
  let callback; const buttons = [], credentials = []; let initialize = 0, nonce = 0;
  const sdk = { initialize(options) { initialize++; callback = options.callback; assert.equal(options.auto_select, false); }, renderButton(_element, options) { buttons.push(options.state); }, disableAutoSelect() {} };
  const broker = new GoogleIdentityBroker(async () => sdk, () => `nonce-${++nonce}`);
  const element = { replaceChildren() {} }; let active = true;
  const owner = { element, active: () => active, status() {}, credential: (value) => credentials.push(value) };
  const remove = broker.mount("client", owner); await pause(); callback({ state: buttons[0], credential: "one" }); callback({ state: buttons[0], credential: "duplicate" });
  remove(); const remove2 = broker.mount("client", owner); await pause(); active = false; callback({ state: buttons[1], credential: "stale" }); active = true;
  callback({ state: buttons[1], credential: "retry" }); remove2(); callback({ state: buttons[1], credential: "unmounted" });
  assert.equal(initialize, 1); assert.notEqual(buttons[0], buttons[1]); assert.deepEqual(credentials, ["one", "retry"]);
});
test("actual Google component remounts a fresh broker nonce after a delayed backend rejection", async (t) => {
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "public-client";
  const pending = []; const f = fixture(t, () => { const d = deferred(); pending.push(d); return d.promise; });
  f.store.dispatch(load("../src/features/auth/authSlice.ts").restoreFinished({ generation: 0, attempt: 0 }));
  const react = load("react"), hooks = load("../src/store/hooks.ts"), identity = load("../src/features/auth/googleIdentity.ts");
  const originals = { useRef: react.useRef, useEffect: react.useEffect, selector: hooks.useAppSelector, store: hooks.useAppStore, broker: identity.googleIdentity };
  t.after(() => { react.useRef = originals.useRef; react.useEffect = originals.useEffect; hooks.useAppSelector = originals.selector; hooks.useAppStore = originals.store; identity.googleIdentity = originals.broker; delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID; });
  let callback, nonce = 0; const states = []; const sdk = { initialize(value) { callback = value.callback; }, renderButton(_element, options) { states.push(options.state); }, disableAutoSelect() {} };
  identity.googleIdentity = new GoogleIdentityBroker(async () => sdk, () => `attempt-${++nonce}`);
  const host = { replaceChildren() {} }; let effect, dependencies, previous, cleanup;
  react.useRef = () => ({ current: host }); react.useEffect = (fn, deps) => { effect = fn; dependencies = deps; };
  hooks.useAppSelector = (select) => select(f.store.getState()); hooks.useAppStore = () => f.store;
  const { GoogleSignIn } = load("../src/features/auth/GoogleSignIn.tsx");
  const render = () => { GoogleSignIn(); if (!previous || dependencies.some((value, index) => value !== previous[index])) { cleanup?.(); previous = dependencies; cleanup = effect(); } };
  t.after(() => cleanup?.());
  render(); await pause(); assert.equal(states.length, 1);
  callback({ state: states[0], credential: "first-google-token" }); render(); await until(() => pending.length === 1);
  pending[0].resolve({ httpError: 401, body: { error: "Try sign-in again" } }); await until(() => !f.store.getState().auth.isSigningIn); render(); await pause();
  assert.equal(states.length, 2); assert.notEqual(states[0], states[1]);
  callback({ state: states[1], credential: "second-google-token" }); render(); await until(() => pending.length === 2);
  pending[1].resolve({ httpError: 401, body: { error: "Still invalid" } }); await until(() => !f.store.getState().auth.isSigningIn);
  assert.equal(JSON.parse(f.calls[1].data).idToken, "second-google-token");
});

const replacement = "44444444-4444-4444-8444-444444444444";
function reconnectFixture(t, onRetry) {
  let attempt = 0;
  return fixture(t, (config) => {
    if (config.url.endsWith("/finish")) return { status: 204 };
    if (++attempt === 1) return { data: { ...wireSession(), transcriptId: SESSION } };
    return onRetry?.(attempt) ?? { data: {
      ...wireSession(), transcriptId: SESSION, sessionId: replacement,
      ticket: "b".repeat(64), wsPath: "/v1/live-sessions/" + replacement + "/stream",
    } };
  });
}

test("a disconnect resumes the same talk on the latest slide without replay or a second mic", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = reconnectFixture(t);
  await readyDeck(f.store);
  const tracks = stream();
  const c = capture(t, f, async () => tracks);
  const first = await finishReady(f, c.controller.start());
  const bridge = new StateBridge(f.store);
  bridge.attach();
  t.after(() => bridge.detach());
  const port = c.nodes[0].port;
  const old = port.messages.at(-1).revision;
  const speak = (revision) => port.onmessage({ data: { type: "pcm", revision, time: 1, buffer: new ArrayBuffer(640) } });
  first.onerror();
  first.serverClose(1006, "");
  assert.equal(f.store.getState().workspace.mic.status, "reconnecting");
  assert.equal(tracks.track.enabled, false);
  speak(old);
  const before = f.store.getState().workspace.snapshot;
  const next = { ...before, version: before.version+1, mainSlideId: slides[1].id,
    displayedSlideId: slides[1].id, visitedSlideIds: [slides[0].id, slides[1].id] };
  f.store.dispatch(snapshotChanged({ snapshot: next, source: "manual", at: Date.now() }));
  t.mock.timers.tick(999);
  assert.equal(f.calls.length, 1);
  t.mock.timers.tick(1);
  await until(() => f.sockets.length === 2);
  assert.deepEqual(JSON.parse(f.calls[1].data), { transcriptId: SESSION });
  const second = f.sockets[1];
  second.open();
  const auth = JSON.parse(second.sent[0]);
  assert.equal(auth.ticket, "b".repeat(64));
  assert.deepEqual(auth.snapshot, next);
  assert.equal(tracks.track.enabled, false);
  second.emit(event("ready", { sessionId: replacement, version: next.version }));
  await pause();
  assert.equal(f.store.getState().workspace.mic.status, "listening");
  assert.equal(tracks.track.enabled, true);
  assert.equal(c.nodes.length, 1);
  speak(old);
  assert.equal(second.sent.length, 1);
  speak(port.messages.at(-1).revision);
  assert.equal(second.sent.length, 2);
  second.emit(event("error", { sessionId: replacement, version: next.version,
    code: "transcript_save_failed", acceptsAudio: true }));
  assert.equal(f.store.getState().live.saveWarning, true);
  speak(port.messages.at(-1).revision);
  assert.equal(second.sent.length, 3);
  assert.equal(f.store.getState().workspace.mic.status, "listening");
  second.emit(event("error", { sessionId: replacement, version: next.version,
    code: "insufficient_credits", acceptsAudio: false }));
  t.mock.timers.tick(30000);
  assert.equal(tracks.track.stopped, 1);
  assert.equal(f.calls.length, 2);
});

test("sustained congestion retries at 1, 2, 4 and 8 seconds then waits for explicit Resume", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = reconnectFixture(t, () => ({ httpError: 502 }));
  await readyDeck(f.store);
  const tracks = stream();
  const c = capture(t, f, async () => tracks);
  const first = await finishReady(f, c.controller.start());
  let now = 0;
  t.mock.method(performance, "now", () => now);
  first.bufferedAmount = 6400;
  const port = c.nodes[0].port;
  for (now of [0, 2000]) port.onmessage({ data: {
    type: "pcm", revision: port.messages.at(-1).revision, time: 1, buffer: new ArrayBuffer(1600),
  } });
  assert.equal(f.store.getState().workspace.mic.status, "reconnecting");
  for (const [i, delay] of [1000, 2000, 4000, 8000].entries()) {
    t.mock.timers.tick(delay - 1);
    await pause();
    assert.equal(f.calls.length, i+1);
    t.mock.timers.tick(1);
    await pause();
    assert.equal(f.calls.length, i+2);
  }
  t.mock.timers.tick(60000);
  assert.equal(f.calls.length, 5);
  assert.equal(f.store.getState().workspace.mic.status, "held");
  assert.equal(tracks.track.stopped, 1);
});

for (const reason of ["hold", "stop", "logout", "switch", "muted", "policy", "expired"]) {
  test("automatic recovery is canceled on " + reason, async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const f = reconnectFixture(t);
    await readyDeck(f.store);
    const tracks = stream();
    const c = capture(t, f, async () => tracks);
    const first = await finishReady(f, c.controller.start());
    first.onerror();
    first.serverClose(reason === "policy" ? 1008 : 1006, "rejected");
    if (reason === "hold") c.controller.hold();
    if (reason === "stop") c.controller.stop();
    if (reason === "logout") await f.store.dispatch(logout());
    if (reason === "switch") f.store.dispatch(deckSelected({ id: replacement, filename: "another.pdf" }));
    if (reason === "muted") tracks.track.onmute();
    if (reason === "expired") {
      const later = Date.now()+301000;
      t.mock.method(Date, "now", () => later);
    }
    t.mock.timers.tick(16000);
    await pause();
    assert.equal(tracks.track.stopped, 1);
    assert.equal(f.calls.filter((call) => call.url.endsWith("/live-sessions")).length, 1);
  });
}

test("browser diagnostics report only counters, elapsed times and slide positions", (t) => {
  const { FollowingMetrics } = load("../src/features/live/FollowingMetrics.ts");
  let now = 1000;
  t.mock.method(performance, "now", () => now);
  t.mock.method(Date, "now", () => now);
  const events = [];
  const state = {
    workspace: { snapshot: { version: 1 }, lastAutoAt: 0, lastManualAt: 0 },
    live: { segments: [{ sequence: 2, at: 1200, text: "PRIVATE" }], publishedSeq: 2, transcriptId: ID },
  };
  const metrics = new FollowingMetrics(state, event => events.push(event));
  now = 1500;
  state.workspace.snapshot.version++;
  state.workspace.lastAutoAt = now;
  metrics.navigation(state);
  metrics.shown(1, 8);
  metrics.shown(2, 3);
  metrics.shown(2, 3);
  now += 1000;
  state.workspace.snapshot.version++;
  state.workspace.lastManualAt = now;
  metrics.navigation(state);
  metrics.shown(3, 4);
  metrics.drop(1600, true);
  metrics.interrupted();
  metrics.retry();
  now += 1000;
  metrics.resumed();
  metrics.finish(true);
  assert.deepEqual(events.map(e => e.type), ["start", "auto", "manual", "interrupted", "resumed", "end"]);
  assert.equal(events[1].finalToDisplayMs, 300);
  assert.equal(events.at(-1).quickCorrections, 1);
  assert.equal(events.at(-1).transitionDroppedMs, 50);
  assert.equal(events.at(-1).offlineMs, 1000);
  assert.equal(events.at(-1).uninterrupted, false);
  assert.ok(!JSON.stringify(events).includes(ID) && !JSON.stringify(events).includes("PRIVATE"));
});

test("rehearsal scores distinguish late, incorrect, manual, missed and unwanted moves", async () => {
  const { score } = await import("../scripts/score-following.mjs");
  const cues = [
    { atMs: 100, kind: "stay" }, { atMs: 1000, kind: "speech", slide: 2 },
    { atMs: 5000, kind: "speech", slide: 3 }, { atMs: 8000, kind: "command", slide: 4 },
    { atMs: 10000, kind: "speech", slide: 5 }, { atMs: 14000, kind: "stay" },
  ];
  const events = [
    { type: "start", atMs: 0 }, { type: "auto", atMs: 80, slide: 4 },
    { type: "auto", atMs: 600, slide: 3 }, { type: "auto", atMs: 3100, slide: 2 },
    { type: "auto", atMs: 5100, slide: 2 }, { type: "auto", atMs: 5200, slide: 3 },
    { type: "auto", atMs: 8700, slide: 4 }, { type: "manual", atMs: 12000, slide: 5 },
    { type: "end", atMs: 30000, uninterrupted: true },
  ];
  const result = score([{ cues, events }]);
  assert.equal(result.speech.late, 1);
  assert.equal(result.speech.wrong, 1);
  assert.equal(result.speech.missed, 1);
  assert.equal(result.command.correctPercent, 100);
  assert.equal(result.stay.correctPercent, 50);
  assert.equal(result.unwanted, 4);
  assert.equal(result.manual, 1);
  assert.equal(result.cueToDisplay.p95Ms, 2100);
  assert.equal(result.finalToDisplay.p95Ms, null);
  assert.throws(() => score([{ cues: cues.reverse(), events }]), /cue/);
});

test("phone relay keeps sending during slide changes and drops outage audio", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = reconnectFixture(t);
  await readyDeck(f.store);
  const { phoneChanged } = load("../src/features/workspace/workspaceSlice.ts");
  f.store.dispatch(phoneChanged("ready"));
  const c = capture(t, f, () => assert.fail("unexpected laptop mic"));
  let relay;
  c.controller.phone.takeStream = async (consume) => {
    relay = consume;
    f.store.dispatch(phoneChanged("streaming"));
  };
  const bridge = new StateBridge(f.store);
  bridge.attach();
  t.after(() => bridge.detach());
  const first = await finishReady(f, c.controller.start(true));
  const current = f.store.getState().workspace.snapshot;
  const version = current.version + 1;
  f.store.dispatch(snapshotChanged({ snapshot: { ...current, version }, source: "auto", at: Date.now() }));
  relay(new ArrayBuffer(1600));
  first.emit(event("stateAck", { version, generation: 2, acceptsAudio: false }));
  relay(new ArrayBuffer(1600));
  assert.equal(first.sent.filter((frame) => frame instanceof ArrayBuffer).length, 2);
  first.serverClose(1006, "");
  relay(new ArrayBuffer(1600));
  t.mock.timers.tick(1000);
  await until(() => f.sockets.length === 2);
  const second = f.sockets[1];
  second.open();
  second.emit(event("ready", { sessionId: replacement, version }));
  await pause();
  assert.equal(second.sent.length, 1);
  relay(new ArrayBuffer(1600));
  assert.equal(second.sent.length, 2);
  c.controller.hold();
  relay(new ArrayBuffer(1600));
  assert.equal(second.sent.length, 2);
});

test("Stop cancels an in-flight replacement grant even when its response arrives late", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const grant = deferred();
  const f = reconnectFixture(t, () => grant.promise);
  await readyDeck(f.store);
  const tracks = stream();
  const c = capture(t, f, async () => tracks);
  const first = await finishReady(f, c.controller.start());
  first.serverClose(1006, "");
  t.mock.timers.tick(1000);
  await until(() => f.calls.length === 2);
  c.controller.stop();
  grant.resolve({ data: { ...wireSession(), transcriptId: SESSION } });
  await pause();
  assert.equal(f.sockets.length, 1);
  assert.equal(tracks.track.stopped, 1);
  assert.equal(f.store.getState().workspace.mic.status, "off");
  assert.equal(f.calls.filter((call) => call.url.endsWith("/finish")).length, 1);
});

for (const [code, reason] of [[1011, "slow consumer"], [1000, "presentation unavailable"]]) {
  test("server end immediately silences the mic and respects the close reason " + reason, async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const f = reconnectFixture(t);
    await readyDeck(f.store);
    const tracks = stream();
    const c = capture(t, f, async () => tracks);
    const first = await finishReady(f, c.controller.start());
    const version = f.store.getState().workspace.snapshot.version;
    first.emit(event("ended", { version, acceptsAudio: false }));
    assert.equal(tracks.track.enabled, false);
    first.serverClose(code, reason);
    t.mock.timers.tick(1000);
    await pause();
    if (code === 1011) {
      assert.equal(f.sockets.length, 2);
      assert.equal(f.store.getState().workspace.mic.status, "reconnecting");
      c.controller.hold();
    } else {
      assert.equal(f.sockets.length, 1);
      assert.equal(tracks.track.stopped, 1);
      assert.equal(f.store.getState().workspace.mic.status, "error");
    }
  });
}
