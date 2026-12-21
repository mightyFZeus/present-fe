import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolveObjectURL } from "node:buffer";
import axios from "axios";

process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
const load = createRequire(import.meta.url);
const React = load("react");
const { renderToStaticMarkup } = load("react-dom/server");
const { Provider } = load("react-redux");
const { makeStore } = load("../src/store/store.ts");
const { api } = load("../src/store/services/api.ts");
const { sessionEstablished, sessionCleared } = load("../src/features/auth/authSlice.ts");
const { presentationsApi } = load("../src/features/presentations/presentationsApi.ts");
const { uploadPresentation } = load("../src/features/presentations/presentationThunks.ts");
const { WorkspaceController } = load("../src/features/workspace/WorkspaceController.ts");
const { SavedPresentations } = load("../src/features/workspace/SavedPresentations.tsx");
const { visibleSavedPresentations, latestPresentationLabel } = load("../src/features/workspace/libraryHelpers.ts");
const { snapshotChanged, micChanged, deckCleared } = load("../src/features/workspace/workspaceSlice.ts");
const { liveEventReceived } = load("../src/features/live/liveSlice.ts");
const { initialSnapshot } = load("../src/features/workspace/navigationHelpers.ts");
const ID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const SLIDE = "33333333-3333-4333-8333-333333333333";
const OLD = "2026-11-16T10:00:00.123456Z";
const NEW = "2026-11-16T10:00:00.123457Z";
const deck = (id = ID, filename = "Fictional workshop.pdf") => ({
  id, filename, format: "pdf", status: "ready", outline: "Prepared context", slideCount: 1,
  createdAt: OLD, updatedAt: OLD,
});
const summary = (value = deck()) => { const { outline: _outline, ...metadata } = value; void _outline; return metadata; };
const slides = [{ id: SLIDE, position: 1, title: "Fictional workshop", text: "", notes: "", meaning: "" }];
const page = (...presentations) => ({ presentations: presentations.map(summary), nextCursor: "" });
const reply = (data, status = 200) => ({ data, status });
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}
const pause = () => new Promise((done) => setImmediate(done));
async function until(check) {
  const deadline = performance.now() + 2000;
  while (!check()) {
    if (performance.now() > deadline) throw new Error("Expected async condition did not occur");
    await pause();
  }
}
function authenticate(store, id = ID) {
  const auth = store.getState().auth;
  store.dispatch(sessionEstablished({
    generation: auth.generation, attempt: auth.loginAttempt,
    accessToken: "private-memory-test-token", expiresAt: Date.now() + 3600_000,
    user: { id, firstName: "Test", lastName: "Presenter", createdAt: OLD, updatedAt: OLD },
  }));
}
function fixture(t, handler, direct = false) {
  const calls = [];
  const client = axios.create({ adapter: async (config) => {
    calls.push(config);
    const value = !direct && config.url === "/v1/presentations/uploads"
      ? reply({ data: { mode: "multipart" } }) : await handler(config);
    const response = { status: value.status ?? 200, statusText: "Test", headers: value.headers ?? {}, config, data: value.data };
    if (response.status >= 400) {
      throw new axios.AxiosError("Request failed", "ERR_BAD_RESPONSE", config, undefined, response);
    }
    return response;
  } });
  const store = makeStore({ client });
  authenticate(store);
  const controller = new WorkspaceController(store);
  controller.attach();
  t.after(() => {
    controller.detach();
    store.dispatch(sessionCleared({ reason: "Test complete" }));
    store.dispatch(api.util.resetApiState());
  });
  return { store, controller, calls };
}
const list = (store, options) => store.dispatch(presentationsApi.endpoints.listPresentations.initiate(undefined, options));
const visible = (store) => visibleSavedPresentations(
  presentationsApi.endpoints.listPresentations.select(undefined)(store.getState()).data?.pages ?? [],
  store.getState().workspace.savedChanges,
);
const html = (f) => renderToStaticMarkup(React.createElement(Provider, { store: f.store },
  React.createElement(SavedPresentations, { controller: f.controller }),
));

// Real RTK Query, Axios base query, store, controller and resources; only HTTP is fake.
test("saved list encodes opaque cursors, sends Bearer and renders real statuses", async (t) => {
  let count = 0;
  const cursor = "opaque+/=cursor";
  const f = fixture(t, () => reply({ data: ++count === 1
    ? { ...page(deck()), nextCursor: cursor }
    : page({ ...deck(OTHER, "Fictional follow-up.pptx"), format: "pptx", status: "processing" }) }));
  await list(f.store).unwrap();
  assert.match(html(f), /Open Fictional workshop.pdf/);
  assert.match(html(f), /Rename Fictional workshop.pdf/);
  assert.match(html(f), /Delete Fictional workshop.pdf/);
  assert.match(html(f), /Load more/);
  await list(f.store, { direction: "forward" }).unwrap();
  assert.deepEqual(visible(f.store).map((row) => row.id), [ID, OTHER]);
  assert.match(html(f), /Preparing/);
  assert.match(html(f), /Available when ready/);
  assert.doesNotMatch(html(f), new RegExp(`<a[^>]+href="/workspace/${OTHER}"`));
  assert.doesNotMatch(html(f), /Load more/);
  assert.equal(new URL(f.calls[1].url, "http://localhost").searchParams.get("cursor"), cursor);
  assert.equal(f.calls[0].headers.get("Authorization"), "Bearer private-memory-test-token");
  assert.equal(JSON.stringify(f.store.getState().api).includes("private-memory-test-token"), false);
});

test("empty library and recoverable list errors stay honest", async (t) => {
  let fail = false;
  const f = fixture(t, () => fail ? reply({ error: "Please retry the library" }, 500) : reply({ data: page() }));
  await list(f.store).unwrap();
  assert.match(html(f), /No presentations yet/);
  fail = true;
  await list(f.store, { forceRefetch: true });
  assert.match(html(f), /Please retry the library/);
  assert.match(html(f), /Try again/);
});

test("only DELETE's exact HTTP 204 contract accepts an empty response", async (t) => {
  let status = 200;
  const f = fixture(t, () => reply(undefined, status));
  await assert.rejects(f.controller.deleteSaved(ID), (error) => error.status === "INVALID_RESPONSE");
  assert.deepEqual(f.store.getState().workspace.savedChanges, {});
  status = 204;
  const get = await f.store.dispatch(presentationsApi.endpoints.getPresentation.initiate(ID));
  assert.equal(get.error.status, "INVALID_RESPONSE");
  await f.controller.deleteSaved(ID);
  assert.deepEqual(f.store.getState().workspace.savedChanges[ID], { deleted: true });
});

test("reopening resets navigation/transcript/assets without uploading or starting capture", async (t) => {
  const f = fixture(t, (config) => config.responseType === "blob"
    ? reply(new Blob(["image"], { type: "image/png" }))
    : reply({ data: config.url.endsWith("/slides") ? slides : deck() }));
  f.controller.openSaved(summary());
  const start = t.mock.method(f.controller.capture, "start", async () => { throw new Error("Explicit microphone action required"); });
  f.controller.setSlides(ID, slides, f.store.getState().workspace.deckIntent);
  await until(() => f.store.getState().workspace.images[SLIDE]?.status === "ready");
  const resource = Object.values(f.store.getState().assets.byKey)[0];
  assert.ok(resolveObjectURL(resource.url));
  f.store.dispatch(snapshotChanged({ snapshot: { ...initialSnapshot(slides), version: 12 }, source: "manual", at: 9 }));
  f.store.dispatch(liveEventReceived({ event: {
    type: "transcript", epoch: OTHER, sessionId: OTHER, generation: 1, version: 12,
    transcriptSeq: 1, held: true, acceptsAudio: false, text: "Old speech", isFinal: true,
  }, at: Date.now() }));
  const intent = f.store.getState().workspace.deckIntent;
  const calls = f.calls.length;
  f.controller.openSaved(summary());
  assert.equal(f.store.getState().workspace.deckIntent, intent + 1);
  assert.equal(f.store.getState().workspace.snapshot, null);
  assert.deepEqual(f.store.getState().live.segments, []);
  assert.equal(resolveObjectURL(resource.url), undefined);
  assert.equal(f.calls.length, calls);
  await f.store.dispatch(presentationsApi.endpoints.getPresentation.initiate(ID)).unwrap();
  await f.store.dispatch(presentationsApi.endpoints.getPresentationSlides.initiate(ID)).unwrap();
  f.controller.setSlides(ID, slides, f.store.getState().workspace.deckIntent);
  assert.equal(f.store.getState().workspace.snapshot.displayedSlideId, SLIDE);
  assert.equal(f.store.getState().workspace.snapshot.held, true);
  assert.equal(f.calls.every((call) => call.method === "get"), true);
  assert.equal(start.mock.callCount(), 0);
});

test("opening a saved deck fences an older upload completion", async (t) => {
  const pending = deferred();
  const f = fixture(t, () => pending.promise);
  const upload = f.controller.upload(new File(["%PDF"], "new.pdf", { type: "application/pdf" }));
  await until(() => f.calls.length === 1);
  f.controller.openSaved(summary(deck(OTHER, "Already prepared.pdf")));
  pending.resolve(reply({ data: deck(ID, "new.pdf") }));
  await upload;
  assert.equal(f.store.getState().workspace.deck.id, OTHER);
  assert.equal(f.store.getState().workspace.upload.status, "idle");
});

test("rename updates only the selected label, preserving navigation and microphone", async (t) => {
  const f = fixture(t, (config) => config.method === "patch"
    ? reply({ data: { ...deck(), filename: "Renamed workshop", updatedAt: NEW } })
    : reply({ data: page(deck()) }));
  await list(f.store).unwrap();
  f.controller.openSaved(summary());
  f.store.dispatch(snapshotChanged({ snapshot: { ...initialSnapshot(slides), version: 9 }, source: "manual", at: 4 }));
  f.store.dispatch(micChanged({ status: "listening" }));
  const before = f.store.getState().workspace;
  const stop = t.mock.method(f.controller.capture, "stop");
  await f.controller.renameSaved(ID, "Renamed workshop");
  const after = f.store.getState().workspace;
  assert.equal(after.deck.filename, "Renamed workshop");
  assert.equal(after.deckIntent, before.deckIntent);
  assert.equal(after.snapshot, before.snapshot);
  assert.equal(after.mic, before.mic);
  assert.equal(stop.mock.callCount(), 0);
  assert.deepEqual(JSON.parse(f.calls.find((call) => call.method === "patch").data), { filename: "Renamed workshop" });
  assert.equal(visible(f.store)[0].filename, "Renamed workshop");
});

test("failed delete preserves resources; successful selected delete clears its deck", async (t) => {
  let fail = true;
  const f = fixture(t, (config) => config.responseType === "blob"
    ? reply(new Blob(["image"], { type: "image/png" }))
    : fail ? reply({ error: "Deletion failed" }, 500) : reply(undefined, 204));
  f.controller.openSaved(summary());
  f.controller.setSlides(ID, slides, f.store.getState().workspace.deckIntent);
  await until(() => f.store.getState().workspace.images[SLIDE]?.status === "ready");
  const resource = Object.values(f.store.getState().assets.byKey)[0];
  const before = f.store.getState().workspace;
  const stop = t.mock.method(f.controller.capture, "stop");
  await assert.rejects(f.controller.deleteSaved(ID));
  assert.deepEqual(f.store.getState().workspace, before);
  assert.ok(resolveObjectURL(resource.url));
  assert.equal(stop.mock.callCount(), 0);
  fail = false;
  await f.controller.deleteSaved(ID);
  assert.equal(f.store.getState().workspace.deck, null);
  assert.equal(f.store.getState().workspace.snapshot, null);
  assert.equal(resolveObjectURL(resource.url), undefined);
  assert.equal(stop.mock.callCount(), 1);
  assert.deepEqual(f.store.getState().workspace.savedChanges[ID], { deleted: true });
});

test("deleting A preserves newly selected B and serializes same-row writes", async (t) => {
  const pending = deferred();
  const f = fixture(t, () => pending.promise);
  f.controller.openSaved(summary());
  const operation = f.controller.deleteSaved(ID);
  await assert.rejects(f.controller.renameSaved(ID, "Cannot race"), /current action/);
  f.controller.openSaved(summary(deck(OTHER, "Fictional other.pdf")));
  const selected = f.store.getState().workspace;
  const stop = t.mock.method(f.controller.capture, "stop");
  pending.resolve(reply(undefined, 204));
  await operation;
  assert.equal(f.store.getState().workspace.deck.id, OTHER);
  assert.equal(f.store.getState().workspace.deckIntent, selected.deckIntent);
  assert.equal(stop.mock.callCount(), 0);
});

test("late rename/delete after account change cannot modify the new account's deck", async (t) => {
  for (const method of ["rename", "delete"]) {
    const pending = deferred();
    const f = fixture(t, () => pending.promise);
    f.controller.openSaved(summary());
    const operation = method === "rename" ? f.controller.renameSaved(ID, "Old account") : f.controller.deleteSaved(ID);
    await until(() => f.calls.length === 1);
    f.store.dispatch(sessionCleared({ reason: "Changed account" }));
    authenticate(f.store, OTHER);
    f.controller.openSaved(summary(deck(OTHER, "New account deck.pdf")));
    pending.resolve(method === "rename"
      ? reply({ data: { ...deck(), filename: "Old account", updatedAt: NEW } }) : reply(undefined, 204));
    await assert.rejects(operation);
    assert.equal(f.store.getState().workspace.deck.id, OTHER);
    assert.equal(f.store.getState().workspace.deck.filename, "New account deck.pdf");
    assert.deepEqual(f.store.getState().workspace.savedChanges, {});
  }
});

test("confirmed delete survives a stale page and failed refresh, and cannot reopen", async (t) => {
  const stale = deferred(), fresh = deferred();
  let reads = 0;
  const f = fixture(t, (config) => config.method === "delete" ? reply(undefined, 204)
    : ++reads === 1 ? reply({ data: page(deck(), deck(OTHER, "Keep this deck.pdf")) })
    : reads === 2 ? stale.promise : fresh.promise);
  await list(f.store).unwrap();
  const pending = list(f.store, { forceRefetch: true });
  await until(() => reads === 2);
  f.controller.openSaved(summary(deck(OTHER, "Keep this deck.pdf")));
  await f.controller.deleteSaved(ID);
  stale.resolve(reply({ data: page(deck(), deck(OTHER, "Keep this deck.pdf")) }));
  await pending;
  await until(() => reads === 3);
  const before = f.store.getState().workspace;
  const stop = t.mock.method(f.controller.capture, "stop");
  assert.deepEqual(visible(f.store).map((row) => row.id), [OTHER]);
  assert.throws(() => f.controller.openSaved(summary()), /deleted/);
  assert.equal(f.store.getState().workspace, before);
  assert.equal(stop.mock.callCount(), 0);
  fresh.resolve(reply({ error: "Refresh unavailable" }, 500));
  await until(() => presentationsApi.endpoints.listPresentations.select(undefined)(f.store.getState()).isError);
  assert.doesNotMatch(html(f), /Fictional workshop/);
  assert.match(html(f), /Keep this deck/);
  f.store.dispatch(deckCleared(OTHER));
  assert.deepEqual(f.store.getState().workspace.savedChanges[ID], { deleted: true });
  f.store.dispatch(sessionCleared({ reason: "Signed out" }));
  assert.deepEqual(f.store.getState().workspace.savedChanges, {});
});

test("confirmed rename survives stale pages/metadata and preserves submillisecond ordering", async (t) => {
  const stale = deferred(), fresh = deferred();
  let reads = 0;
  const renamed = { ...deck(), filename: "Latest workshop title", updatedAt: NEW };
  const f = fixture(t, (config) => config.method === "patch" ? reply({ data: renamed })
    : ++reads === 1 ? reply({ data: page(deck()) }) : reads === 2 ? stale.promise : fresh.promise);
  await list(f.store).unwrap();
  const pending = list(f.store, { forceRefetch: true });
  await until(() => reads === 2);
  await f.controller.renameSaved(ID, renamed.filename);
  stale.resolve(reply({ data: page(deck()) }));
  await pending;
  await until(() => reads === 3);
  fresh.resolve(reply({ error: "Refresh unavailable" }, 500));
  await until(() => presentationsApi.endpoints.listPresentations.select(undefined)(f.store.getState()).isError);
  assert.equal(visible(f.store)[0].filename, renamed.filename);
  f.controller.openSaved(summary());
  assert.equal(f.store.getState().workspace.deck.filename, renamed.filename);
  assert.equal(latestPresentationLabel(summary(), renamed).filename, renamed.filename);
  assert.doesNotMatch(html(f), /Fictional workshop/);
  assert.match(html(f), /Latest workshop title/);
});

test("successful upload invalidates the subscribed saved library", async (t) => {
  let reads = 0;
  let now = 100;
  const clock = t.mock.method(performance, "now", () => now);
  const log = t.mock.method(console, "info", () => {});
  const uploaded = { ...deck(OTHER, "New upload.pdf"), status: "queued" };
  const f = fixture(t, (config) => {
    if (config.method !== "post") return reply({ data: ++reads === 1 ? page() : page(uploaded) });
    now += 200;
    config.onUploadProgress({ loaded: 32, total: 100 });
    now += 900;
    config.onUploadProgress({ loaded: 100, total: 100, event: { timeStamp: now - 100 } });
    now += 400;
    return reply({ data: uploaded }, 202);
  });
  await list(f.store).unwrap();
  await uploadPresentation(f.store, new File(["%PDF"], "New upload.pdf", { type: "application/pdf" })).unwrap();
  clock.mock.restore();
  await until(() => visible(f.store).some((row) => row.id === OTHER));
  assert.equal(reads, 2);
  assert.equal(visible(f.store)[0].status, "queued");
  assert.deepEqual(log.mock.calls[0].arguments, ["presentation browser upload timing", {
    presentationId: OTHER, sourceBytes: 4, browserSendMs: 1000, browserWaitMs: 500, browserTotalMs: 1500,
  }]);
  assert.equal(f.calls.at(-1).headers.get("X-Upload-Timing"), `${OTHER},1000,1500`);
  await list(f.store, { forceRefetch: true }).unwrap();
  assert.equal(f.calls.at(-1).headers.get("X-Upload-Timing"), undefined);
});

test("an incomplete upload progress event leaves the split unknown and stays in its workspace", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const f = fixture(t, (config) => {
    if (config.method !== "post") return reply({ data: page(deck()) });
    config.onUploadProgress({ loaded: 2, total: 5 });
    return reply({ data: deck() }, 202);
  });
  const file = new File(["%PDF"], "private.pdf");
  await uploadPresentation(f.store, file, undefined, OTHER).unwrap();
  const timing = log.mock.calls[0].arguments[1];
  assert.equal(timing.browserSendMs, null);
  assert.equal(timing.browserWaitMs, null);
  await list(f.store).unwrap();
  assert.equal(f.calls.at(-1).headers.get("X-Upload-Timing"), undefined);
  const shared = presentationsApi.endpoints.listPresentations;
  await f.store.dispatch(shared.initiate(OTHER)).unwrap();
  assert.equal(f.calls.at(-1).headers.get("X-Upload-Timing"), `${ID},-,${timing.browserTotalMs}`);
});

test("signing out discards upload timings before a new account opens the library", async (t) => {
  t.mock.method(console, "info", () => {});
  const f = fixture(t, (config) => config.method === "post"
    ? reply({ data: deck() }, 202) : reply({ data: page() }));
  await uploadPresentation(f.store, new File(["%PDF"], "private.pdf")).unwrap();
  f.store.dispatch(sessionCleared({ reason: "Signed out" }));
  authenticate(f.store, OTHER);
  await list(f.store).unwrap();
  assert.equal(f.calls.at(-1).headers.get("X-Upload-Timing"), undefined);
});


test("Cadence preparation follows backend status and disappears on ready or failed", async (t) => {
  let status = "queued";
  const f = fixture(t, () => reply({ data: page({ ...deck(), status }) }));
  for (const next of ["queued", "processing", "ready", "failed"]) {
    status = next;
    await list(f.store, { forceRefetch: true }).unwrap();
    const markup = html(f);
    if (next === "queued" || next === "processing") {
      assert.match(markup, /deck-preparation-logo/);
      assert.match(markup, next === "queued" ? /Waiting in queue/ : /Preparing slides/);
      assert.match(markup, /Available when ready/);
      assert.match(markup, /class="saved-open is-disabled" aria-disabled="true"/);
      assert.doesNotMatch(markup, new RegExp(`<a[^>]+href="/workspace/${ID}"`));
      assert.doesNotMatch(markup, /saved-cover-title/);
    } else {
      assert.doesNotMatch(markup, /deck-preparation-logo/);
      assert.match(markup, /saved-cover-title/);
      assert.doesNotMatch(markup, /(?:KLYDIE|PREZNTLY) \/ DECK/);
      assert.match(markup, next === "ready" ? /Open presentation/ : /Preparation failed/);
    }
  }
});

test("failed decks keep worker instructions out of the library and slide preview", async (t) => {
  const { SlideStage } = load("../src/features/workspace/SlideStage.tsx");
  const failed = { ...deck(), status: "failed", error: "" };
  const f = fixture(t, () => reply({ data: page({ ...failed }) }));
  for (const [error, expected] of [
    ["preparation failed; check worker configuration and upload a valid file", /Please try uploading your presentation again later/],
    ["not enough Prezntly credits", /not enough Klydie credits/],
    ["not enough Klydie credits", /not enough Klydie credits/],
    ["this document is too long. Choose a file with up to 50 pages or slides", /up to 50 pages or slides/],
  ]) {
    failed.error = error;
    await list(f.store, { forceRefetch: true }).unwrap();
    const preview = renderToStaticMarkup(React.createElement(Provider, { store: f.store },
      React.createElement(SlideStage, { controller: f.controller, deck: failed, slides: [] })));
    for (const markup of [html(f), preview]) {
      assert.doesNotMatch(markup, /worker configuration|upload a valid file/i);
      assert.match(markup, expected);
    }
  }
});

test("the chooser and upload action accept the same ten document formats", async (t) => {
  const { acceptedDocuments, documentTitle } = load("../src/features/presentations/documentFormats.ts");
  const formats = ["pdf", "pptx", "ppt", "odp", "docx", "doc", "odt", "rtf", "txt", "md"];
  assert.deepEqual(acceptedDocuments.split(","), formats.map((format) => "." + format));
  const f = fixture(t, (config) => {
    const file = config.data.get("document");
    assert.equal(config.data.get("memberIds"), JSON.stringify([OTHER]));
    const format = file.name.split(".").at(-1).toLowerCase();
    return reply({ data: { ...deck(ID, file.name), format, status: "queued" } }, 202);
  });
  for (const format of formats) {
    const file = new File(["example"], "Report.v1." + format.toUpperCase());
    assert.equal(documentTitle(file.name), "Report.v1");
    const result = await uploadPresentation(f.store, file, [OTHER], OTHER).unwrap();
    assert.equal(result.format, format);
  }
  assert.equal(f.calls.length, 2 * formats.length);
});

test("30 MB is a file limit and invalid uploads never reach the API", async (t) => {
  const f = fixture(t, () => reply({ data: deck() }, 202));
  const exact = new File([new Uint8Array(30_000_000)], "brief.docx");
  await uploadPresentation(f.store, exact).unwrap();
  for (const file of [
    new File([exact, "x"], "large.docx"),
    new File(["x"], "report.docx.exe"),
    new File(["x"], "x".repeat(254) + ".txt"),
    new File([], "empty.md"),
  ]) {
    const result = await uploadPresentation(f.store, file);
    assert.equal(result.meta.requestStatus, "rejected");
  }
  assert.equal(f.calls.length, 2);
});

test("the workspace shows document limits and exposes zoom for a ready Word page", (t) => {
  const { UploadPanel } = load("../src/features/workspace/UploadPanel.tsx");
  const { SlideStage } = load("../src/features/workspace/SlideStage.tsx");
  const { deckSelected } = load("../src/features/workspace/workspaceSlice.ts");
  const { assetLoaded } = load("../src/features/presentations/assetsSlice.ts");
  const { store, controller } = fixture(t, () => { throw new Error("Unexpected network request"); });
  const render = (component, props) => renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(component, { controller, ...props })));
  const picker = render(UploadPanel);
  assert.match(picker, /30 MB and 50 pages or slides/);
  assert.match(picker, /accept="\.pdf,\.pptx,\.ppt,\.odp,\.docx,\.doc,\.odt,\.rtf,\.txt,\.md"/);
  const document = { ...deck(ID, "Report.docx"), format: "docx" };
  store.dispatch(deckSelected(document));
  store.dispatch(snapshotChanged({ snapshot: initialSnapshot(slides), source: "control", at: 0 }));
  store.dispatch(assetLoaded({
    key: "/v1/presentations/" + ID + "/slides/" + SLIDE + "/image",
    url: "blob:fixture", contentType: "image/png", size: 10,
  }));
  const stage = render(SlideStage, { slides, deck: document });
  assert.match(stage, /aria-label="Zoom preview"/);
  assert.match(stage, /aria-pressed="false"/);
});

const reservePath = "/v1/presentations/uploads";
const uploadURL = "https://s3.los.brimble.io/private/presentations/" + ID +
  "/direct/source/" + "a".repeat(64) + "?X-Amz-Signature=temporary";
const grant = { mode: "direct", uploadId: ID, url: uploadURL, contentType: "application/pdf" };

test("a direct upload sends only file bytes to storage and queues once in the same workspace", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const file = new File(["%PDF-1.7"], "private.pdf");
  const f = fixture(t, (config) => {
    if (config.url === reservePath) return reply({ data: grant });
    if (config.url === uploadURL) {
      config.onUploadProgress({ loaded: file.size, total: file.size });
      return reply("");
    }
    return reply({ data: { ...deck(), status: "queued" } }, 202);
  }, true);
  const result = await uploadPresentation(f.store, file, [SLIDE], OTHER);
  assert.equal(result.payload.id, ID);
  assert.deepEqual(f.calls.map((r) => r.url), [reservePath, uploadURL, reservePath + "/" + ID + "/complete"]);
  const [start, put, complete] = f.calls;
  for (const call of [start, complete]) {
    assert.equal(call.headers.get("X-Workspace-ID"), OTHER);
    assert.match(call.headers.get("Authorization"), /^Bearer /);
    assert.deepEqual(JSON.parse(call.data), { filename: file.name, size: file.size, memberIds: [SLIDE] });
  }
  assert.equal(put.method, "put");
  assert.equal(put.data, file);
  assert.equal(put.headers.get("Authorization"), undefined);
  assert.equal(put.headers.get("X-Workspace-ID"), undefined);
  assert.equal(put.headers.get("If-None-Match"), "*");
  assert.equal(put.headers.get("Content-Type"), "application/pdf");
  assert.equal(put.withCredentials, false);
  assert.equal(put.withXSRFToken, false);
  assert.equal(log.mock.calls[0].arguments[1].presentationId, ID);
  assert.doesNotMatch(JSON.stringify([result, f.store.getState(), log.mock.calls.map((c) => c.arguments)]), /X-Amz-Signature/);
});

test("only pre-completion transfer failures allow a multipart fallback", async (t) => {
  for (const failure of ["oldAPI", "permission", "malformed", "transfer", "completion"]) {
    const f = fixture(t, (config) => {
      if (config.url === reservePath) {
        if (failure === "oldAPI") return reply({}, 404);
        if (failure === "permission") return reply({}, 403);
        if (failure === "malformed") return reply({ data: { ...grant, url: "https://example.org" } });
        return reply({ data: grant });
      }
      if (config.url === uploadURL) {
        if (failure === "transfer") throw new Error(uploadURL);
        return reply("");
      }
      if (config.url.endsWith("/complete")) throw new Error("Lost response");
      return reply({ data: deck() }, 202);
    }, true);
    const result = await uploadPresentation(f.store, new File(["%PDF-"], "report.pdf"));
    const fallback = ["oldAPI", "transfer"].includes(failure);
    assert.equal(result.meta.requestStatus, fallback ? "fulfilled" : "rejected", failure);
    assert.equal(f.calls.filter((r) => r.data instanceof FormData).length, Number(fallback));
    assert.equal(f.calls.some((r) => r.url.startsWith("https://example.org")), false);
    assert.doesNotMatch(JSON.stringify(result), /X-Amz-Signature/);
  }
});

test("ending a session during the PUT cancels storage and prevents completion and fallback", async (t) => {
  const pending = deferred();
  const f = fixture(t, (config) => config.url === reservePath ? reply({ data: grant }) : pending.promise, true);
  const task = uploadPresentation(f.store, new File(["%PDF-"], "report.pdf"));
  await until(() => f.calls.length === 2);
  f.store.dispatch(sessionCleared({ reason: "Signed out" }));
  authenticate(f.store, OTHER);
  pending.resolve(reply(""));
  assert.equal((await task).meta.requestStatus, "rejected");
  assert.equal(f.calls[1].signal.aborted, true);
  assert.equal(f.calls.length, 2);
});

const partSize = 5341192;
const largePDF = new File([new Uint8Array(21364765)], "talk.pdf");
const partURLs = Array.from({ length: 4 }, (_, i) =>
  uploadURL.replace("/direct/source/", "/direct/parts/") + "&uploadId=privatePart&partNumber=" + (i + 1));
const partGrant = { mode: "parts", uploadId: ID, partSize, urls: partURLs };

test("large PDF sends four parallel slices, retries one and keeps ETags in page order", async (t) => {
  t.mock.method(console, "info", () => {});
  const gates = partURLs.map(() => deferred());
  const attempts = [0, 0, 0, 0];
  const f = fixture(t, async (config) => {
    if (config.url === reservePath + "/parts") return reply({ data: partGrant });
    const i = partURLs.indexOf(config.url);
    if (i >= 0) {
      attempts[i]++;
      assert.equal(config.data.size, i === 3 ? partSize - 3 : partSize);
      assert.equal(config.headers.get("Authorization"), undefined);
      assert.equal(config.headers.get("X-Workspace-ID"), undefined);
      await gates[i].promise;
      if (i === 2 && attempts[i] === 1) return reply({}, 503);
      config.onUploadProgress({ loaded: config.data.size, total: config.data.size });
      return { ...reply(""), headers: { etag: "tag" + i } };
    }
    assert.equal(config.url, reservePath + "/" + ID + "/complete");
    assert.equal(config.headers.get("X-Workspace-ID"), OTHER);
    assert.deepEqual(JSON.parse(config.data).partTags, ["tag0", "tag1", "tag2", "tag3"]);
    return reply({ data: { ...deck(), status: "queued" } }, 202);
  }, true);
  const task = uploadPresentation(f.store, largePDF, [SLIDE], OTHER);
  await until(() => f.calls.length === 5);
  for (const gate of gates.reverse()) gate.resolve();
  const result = await task;
  assert.equal(result.meta.requestStatus, "fulfilled");
  assert.deepEqual(attempts, [1, 1, 2, 1]);
  assert.doesNotMatch(JSON.stringify(result), /privatePart|X-Amz-Signature/);
});

test("parallel grants are scoped, cancel with logout and never retry a lost completion", async (t) => {
  for (const mode of ["malformed", "logout", "ambiguous", "old"]) {
    const pending = deferred();
    const f = fixture(t, (config) => {
      if (config.url === reservePath + "/parts") {
        if (mode === "old") return reply({}, 404);
        const urls = mode === "malformed" ? [...partURLs].reverse() : partURLs;
        return reply({ data: { ...partGrant, urls } });
      }
      if (config.url === reservePath) return reply({ data: grant });
      if (config.method === "put") return mode === "logout" ? pending.promise : reply("");
      if (mode === "ambiguous") {
        assert.deepEqual(JSON.parse(config.data).partTags, []);
        throw new Error("Lost response");
      }
      return reply({ data: deck() }, 202);
    }, true);
    const task = uploadPresentation(f.store, largePDF);
    if (mode === "logout") {
      await until(() => f.calls.length === 5);
      f.store.dispatch(sessionCleared({ reason: "Signed out" }));
      pending.resolve(reply(""));
      assert.ok(f.calls.slice(1).every((call) => call.signal.aborted));
    }
    const result = await task;
    assert.equal(result.meta.requestStatus, mode === "old" ? "fulfilled" : "rejected");
    assert.equal(f.calls.length, { old: 4, malformed: 1, logout: 5, ambiguous: 6 }[mode]);
  }
});

test("a large PDF still uploads in parallel without AbortSignal.any", async (t) => {
  const original = Object.getOwnPropertyDescriptor(AbortSignal, "any");
  t.after(() => { if (original) Object.defineProperty(AbortSignal, "any", original); });
  Reflect.deleteProperty(AbortSignal, "any");
  assert.equal(typeof AbortSignal.any, "undefined");
  t.mock.method(console, "info", () => {});
  const gate = deferred();
  const f = fixture(t, async (config) => {
    if (config.url === reservePath + "/parts") return reply({ data: partGrant });
    if (partURLs.includes(config.url)) {
      await gate.promise;
      return reply("");
    }
    return reply({ data: deck() }, 202);
  }, true);
  const task = uploadPresentation(f.store, largePDF);
  await until(() => f.calls.length > 0);
  assert.equal(f.calls[0].url, reservePath + "/parts");
  await until(() => f.calls.length === 5);
  assert.deepEqual(f.calls.slice(1).map((call) => call.url), partURLs);
  gate.resolve();
  assert.equal((await task).meta.requestStatus, "fulfilled");
  assert.equal(f.calls.length, 6);
  assert.equal(f.calls.at(-1).url, reservePath + "/" + ID + "/complete");
});

test("a failed part aborts sibling transfers before a single-file fallback", async (t) => {
  t.mock.method(console, "info", () => {});
  const stopped = [];
  const f = fixture(t, async (config) => {
    if (config.url === reservePath + "/parts") return reply({ data: partGrant });
    const index = partURLs.indexOf(config.url);
    if (index === 0) return reply({}, 403);
    if (index > 0) {
      await new Promise((resolve) => config.signal.addEventListener("abort", resolve, { once: true }));
      stopped.push(index);
      return reply("");
    }
    if (config.url === reservePath) {
      assert.deepEqual(stopped.sort(), [1, 2, 3]);
      return reply({ data: grant });
    }
    if (config.url === uploadURL) {
      assert.equal(config.signal.aborted, false);
      return reply("");
    }
    return reply({ data: deck() }, 202);
  }, true);
  const result = await uploadPresentation(f.store, largePDF);
  assert.equal(result.meta.requestStatus, "fulfilled");
  assert.deepEqual(f.calls.map((c) => c.url), [
    reservePath + "/parts", ...partURLs, reservePath, uploadURL, reservePath + "/" + ID + "/complete",
  ]);
  assert.equal(JSON.parse(f.calls.at(-1).data).partId, undefined);
});
