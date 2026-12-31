import { createAsyncThunk } from "@reduxjs/toolkit";
import type { AppStore } from "@/store/store";
import type { ApiError } from "@/lib/api/apiTypes";
import type { ApiThunkConfig } from "@/lib/api/thunkTypes";
import { request } from "@/lib/api/request";
import { invalidResponse, presentationPath, unwrapData } from "@/lib/api/responseHelpers";
import { LiveClient } from "./LiveClient";
import { readLiveSession, validSnapshot } from "./liveValidationHelpers";
import { finishTranscript } from "@/features/transcripts/transcriptDownload";
import { currentWorkspaceId } from "@/features/workspace/workspaceScope";
import { creditLimitReached } from "@/features/credits/creditNoticeSlice";
import { liveInterrupted, livePreparing, liveConnecting, liveEventReceived, liveFailed, liveStopped, liveStopping, liveUpdating, transcriptFinished } from "./liveSlice";
import type { LiveState } from "./liveSlice";
import type { LiveSessionMetadata, NavigationSnapshot } from "./liveTypes";

export const connectLiveSession = createAsyncThunk<
  LiveSessionMetadata, { presentationId: string; snapshot: NavigationSnapshot; transcriptId?: string; retry?: boolean }, ApiThunkConfig
>("live/connect", async ({ presentationId, snapshot, transcriptId, retry }, context) => {
  if (!validSnapshot(snapshot)) return context.rejectWithValue({ status: 400, message: "A valid navigation snapshot is required." });
  let path: string;
  try { path = `${presentationPath(presentationId)}/live-sessions`; }
  catch { return context.rejectWithValue({ status: 400, message: "A valid presentation UUID is required." }); }
  const runtime = context.extra;
  const generation = runtime.auth().generation;
  const scope = currentWorkspaceId();
  const member = !!scope && scope !== runtime.auth().user?.id;
  const intent = runtime.beginLive();
  context.dispatch(livePreparing(presentationId));
  const owned = () => runtime.isCurrent(generation) && runtime.isLiveIntent(intent);
  const fail = (error: ApiError) => {
    if (owned()) {
      if (retry && (error.status === "NETWORK_ERROR" || [502, 503, 504].includes(Number(error.status)))) {
        context.dispatch(liveInterrupted());
        return context.rejectWithValue(error);
      }
      context.dispatch(error.status === "CANCELLED" ? liveStopped() : liveFailed(error.message));
      if (owned()) runtime.cancelLive();
    }
    return context.rejectWithValue(error);
  };
  if (context.signal.aborted || !owned()) return fail({ status: "CANCELLED", message: "The live connection was cancelled." });
  const result = await request({ url: path, method: "POST", data: transcriptId ? { transcriptId } : {}, timeoutMs: retry ? 5000 : undefined }, context);
  if (result.error) return fail(result.error);
  const session = runtime.origin ? readLiveSession(unwrapData(result.data), runtime.origin) : undefined;
  if (!runtime.isCurrent(generation) || !runtime.isLiveIntent(intent)) {
    return context.rejectWithValue({ status: "STALE_SESSION", message: "The live connection was superseded." });
  }
  if (context.signal.aborted) return fail({ status: "CANCELLED", message: "The live connection was cancelled." });
  if (scope !== currentWorkspaceId()) return fail({ status: "STALE_SESSION", message: "Workspace changed." });
  if (!session || (retry && session.transcriptId !== transcriptId)) return fail(invalidResponse());
  // Tickets are only transient local variables and the socket's one-use auth field.
  const { ticket: _ticket, ...metadata } = session;
  void _ticket;
  let interrupted = false;
  const finish = (message: string, transient = false) => {
    if (!owned()) return;
    if (transient && session.transcriptId && (retry || connectedOnce)) {
      interrupted = true;
      context.dispatch(liveInterrupted());
      return;
    }
    context.dispatch(liveFailed(message));
    if (owned()) runtime.cancelLive();
  };
  let connectedOnce = false;
  const client: LiveClient = new LiveClient(session, snapshot, runtime.origin!, runtime.socketFactory, {
    active: (): boolean => owned() && runtime.live === client,
    event: (event) => {
      if (event.type === "ready") connectedOnce = true;
      if (event.type === "error" && event.code === "insufficient_credits") {
        if (member) {
          finish("The workspace has run out of presentation credits.");
          return;
        }
        context.dispatch(creditLimitReached());
        if (!event.acceptsAudio) return;
      }
      context.dispatch(liveEventReceived({ event, at: Date.now() }));
    },
    error: finish,
    ended: () => finish("The live session expired. Resume following when ready."),
  });
  runtime.setLive(client);
  context.dispatch(liveConnecting({ session: metadata, presentationId }));
  const stop = () => {
    if (runtime.isCurrent(generation) && runtime.isLiveIntent(intent)) {
      runtime.cancelLive();
      context.dispatch(liveStopped());
    }
  };
  context.signal.addEventListener("abort", stop, { once: true });
  try {
    if (context.signal.aborted || !owned()) {
      stop();
      return fail({ status: "CANCELLED", message: "The live connection was cancelled." });
    }
    const connected = await client.connect();
    if (!runtime.isCurrent(generation) || !runtime.isLiveIntent(intent)) {
      return context.rejectWithValue({ status: "STALE_SESSION", message: "The live connection was superseded." });
    }
    return connected;
  } catch {
    if (interrupted) return context.rejectWithValue({ status: "NETWORK_ERROR", message: "Connection interrupted." });
    return fail({
      status: context.signal.aborted ? "CANCELLED" : "NETWORK_ERROR",
      message: "The live session could not become ready.",
    });
  } finally {
    context.signal.removeEventListener("abort", stop);
  }
});

export function sendLivePcm(store: AppStore, pcm: ArrayBuffer | Uint8Array) {
  if (!store.resources.live) throw new Error("Connect a live session first.");
  return store.resources.live.sendPcm(pcm);
}
export function updateLiveSnapshot(store: AppStore, snapshot: NavigationSnapshot) {
  if (!store.resources.live) throw new Error("Connect a live session first.");
  store.resources.live.updateSnapshot(snapshot);
  if (store.getState().live.status === "ready") store.dispatch(liveUpdating(snapshot.held));
}
export const stopLiveSession = createAsyncThunk<void, void, ApiThunkConfig>(
  "live/stop", (_, context) => {
    context.extra.cancelLive();
    context.dispatch(liveStopped());
  },
);

export const finishLiveSession = createAsyncThunk<
  void,
  { graceful: boolean },
  ApiThunkConfig & { state: { live: LiveState } }
>(
  "live/finish", async ({ graceful }, context) => {
    const { auth, live } = context.getState();
    const runtime = context.extra;
    const client = runtime.live;
    if (live.status === "stopping") {
      if (!graceful) context.dispatch(stopLiveSession());
      return;
    }
    if (graceful && client) {
      context.dispatch(liveStopping());
      await client.finish();
    }
    if (!runtime.isCurrent(auth.generation)) return;
    if (runtime.live && runtime.live !== client) return;
    if (runtime.live === client) context.dispatch(stopLiveSession());

    const current = context.getState().live;
    if (current.session?.sessionId !== live.session?.sessionId || current.transcriptId !== live.transcriptId) return;
    context.dispatch(transcriptFinished());
    if (auth.accessToken && live.presentationId && live.transcriptId) {
      await context.dispatch(finishTranscript({
        presentationId: live.presentationId,
        transcriptId: live.transcriptId,
      }));
    }
  },
);
