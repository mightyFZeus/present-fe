import { milestone } from "@/features/analytics/analytics";
import { FollowingMetrics } from "@/features/live/FollowingMetrics";
import { accessIssue, microphoneIssues, type MicrophoneIssue } from "./microphoneIssues";
import { presentationPhoneOptionsChanged } from "@/features/workspace/presentationSlice";
import type { FollowAction } from "@/features/phoneMic/following";
import { PhoneMicHost, canStart } from "@/features/phoneMic/PhoneMicHost";
import type { AppStore } from "@/store/store";
import { connectLiveSession, finishLiveSession, sendLivePcm, stopLiveSession } from "@/features/live/liveThunks";
import { sessionCleared } from "@/features/auth/authSlice";
import { currentWorkspaceId, presentationQueryId } from "@/features/workspace/workspaceScope";
import { presentationsApi } from "@/features/presentations/presentationsApi";
import { micChanged, micLevel, snapshotChanged } from "@/features/workspace/workspaceSlice";

export interface CaptureEnvironment {
  context(): AudioContext;
  media(): Promise<MediaStream>;
  worklet(context: AudioContext): AudioWorkletNode;
}
const browserEnvironment: CaptureEnvironment = {
  context: () => new AudioContext(),
  media: () => {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No microphone API", "NotSupportedError");
    return navigator.mediaDevices.getUserMedia({
      audio: { channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true }, video: false,
    });
  },
  worklet: (context) => new AudioWorkletNode(context, "present-capture", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }),
};
const retryDelays = [1000, 2000, 4000, 8000];

interface Operation {
  metrics?: FollowingMetrics;
  scope: string;
  attempts: number;
  retryTimer?: ReturnType<typeof setTimeout>;
  deadline?: number;
  expiry?: ReturnType<typeof setTimeout>;
  stable?: ReturnType<typeof setTimeout>;
  recovering?: boolean;
  phone: boolean;
  context: AudioContext;
  auth: number;
  deck: number;
  version: number;
  cancelled: boolean;
  listening: boolean;
  revision: string;
  stream?: MediaStream;
  sessionId?: string;
  source?: MediaStreamAudioSourceNode;
  node?: AudioWorkletNode;
  gain?: GainNode;
  abort?: () => void;
  unbindSession?: () => void;
  unbindLive?: () => void;
}

export class CaptureController {
  private operation?: Operation;
  private unsubscribe?: () => void;
  readonly phone: PhoneMicHost;
  constructor(private store: AppStore, private environment = browserEnvironment) {
    this.phone = new PhoneMicHost(store, (reason) => {
      if (!this.operation?.phone) return;
      this.hold(reason, true);
      if (this.store.getState().workspace.phone === "paused") {
        this.store.dispatch(presentationPhoneOptionsChanged(true));
      }
    }, (action) => this.phoneAction(action));
  }

  private phoneAction(action: FollowAction) {
    if (action === "stop") return this.stop();
    if (action === "hold") {
      if (this.operation?.phone) this.hold();
      return;
    }
    const { workspace, auth } = this.store.getState();
    if (this.operation || workspace.phone !== "ready" || !workspace.snapshot ||
        (typeof document !== "undefined" && document.hidden) ||
        (!auth.browserSessionId && (auth.expiresAt ?? 0) <= Date.now())) return;
    void this.start(true);
  }

  attach() { this.unsubscribe?.(); this.unsubscribe = this.store.subscribe(() => this.sync()); }
  detach(stopTransport = true) {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    if (stopTransport) this.stop(false);
    else {
      if (this.operation) this.dispose(this.operation);
      this.phone.disconnect();
    }
  }

  private owned(op: Operation) {
    const state = this.store.getState();
    return this.operation === op && !op.cancelled && state.auth.generation === op.auth &&
      state.workspace.deckIntent === op.deck && currentWorkspaceId() === op.scope && !!state.auth.accessToken &&
      (!!state.auth.browserSessionId || (state.auth.expiresAt ?? 0) > Date.now()) &&
      (!op.sessionId || (state.live.session?.sessionId === op.sessionId && Date.parse(state.live.session.expiresAt) > Date.now()));
  }
  private valid(op: Operation) {
    if (this.operation === op && !op.cancelled &&
        ((op.deadline && op.deadline <= Date.now()) || currentWorkspaceId() !== op.scope)) {
      this.hold("The session ended. Resume following when ready.", true);
      return false;
    }
    if (this.owned(op)) return true;
    this.dispose(op, false);
    const auth = this.store.getState().auth;
    if (!auth.browserSessionId && auth.accessToken && (auth.expiresAt ?? 0) <= Date.now()) {
      this.store.dispatch(sessionCleared({ reason: "Session expired." }));
    }
    return false;
  }
  private dispose(op: Operation, abortConnection = true, completed = false) {
    if (op.cancelled) return;
    op.cancelled = true;
    clearTimeout(op.retryTimer);
    clearTimeout(op.expiry);
    clearTimeout(op.stable);
    if (this.operation === op) this.operation = undefined;
    op.unbindLive?.(); op.unbindSession?.();
    if (op.phone) this.phone.hold();
    for (const track of op.stream?.getTracks() ?? []) {
      track.onended = track.onmute = null;
      track.stop();
    }
    if (abortConnection) op.abort?.();
    if (op.node) {
      op.node.port.onmessage = null; op.node.onprocessorerror = null;
      try { op.node.port.postMessage({ type: "revision", enabled: false, revision: "stopped" }); op.node.disconnect(); } catch { /* Closing graph. */ }
    }
    try { op.source?.disconnect(); op.gain?.disconnect(); } catch { /* Closing graph. */ }
    op.context.onstatechange = null;
    void op.context.close().catch(() => {});
    op.metrics?.finish(completed);
  }
  private externalStop(op: Operation, awaitingClose = false) {
    const state = this.store.getState();
    const active = this.operation === op && !op.cancelled &&
      state.auth.generation === op.auth && state.workspace.deckIntent === op.deck &&
      !!state.auth.accessToken && (!op.sessionId || state.live.session?.sessionId === op.sessionId);
    this.dispose(op, false);
    if (!active) return;
    if (!state.auth.browserSessionId && (state.auth.expiresAt ?? 0) <= Date.now()) {
      this.store.dispatch(sessionCleared({ reason: "Session expired." }));
      return;
    }
    this.markHeld();
    const current = this.store.getState();
    if (this.operation || current.auth.generation !== op.auth || current.workspace.deckIntent !== op.deck) return;
    const error = awaitingClose ? undefined :
      (state.live.status === "error" && state.live.error) ||
      "The live connection ended. Start following when you are ready.";
    this.store.dispatch(micChanged({ status: "error", error }));
  }
  private markHeld() {
    const s = this.store.getState().workspace.snapshot;
    if (s && !s.held) this.store.dispatch(snapshotChanged({ snapshot: { ...s, held: true, version: s.version + 1 }, source: "control", at: Date.now() }));
  }

  private interruptMicrophone(op: Operation, issue: MicrophoneIssue) {
    if (this.valid(op)) this.hold(microphoneIssues[issue].message, true, issue);
  }

  // Warm the context in the click; acquire muted permission before opening a paid stream.
  async start(fromPhone = false) {
    const state = this.store.getState();
    const deck = state.workspace.deck; const snapshot = state.workspace.snapshot;
    const presentation = deck ? presentationsApi.endpoints.getPresentation.select(presentationQueryId(deck.id))(state).data : undefined;
    const ready = presentation?.status === "ready" && presentation.canPresent !== false;
    if (!canStart(state.workspace.phone)) return;
    if (!state.auth.accessToken || !ready || !deck || !snapshot || state.live.status === "stopping") return;
    if (this.operation) this.dispose(this.operation);
    void this.store.dispatch(stopLiveSession());
    let context: AudioContext;
    try { context = this.environment.context(); }
    catch {
      this.store.dispatch(micChanged({ status: "error", issue: "unsupported", error: "This browser cannot start audio capture." }));
      return;
    }
    const warming = context.resume().then(() => true, () => false);
    const next = { ...snapshot, held: false, version: snapshot.version + 1 };
    this.store.dispatch(snapshotChanged({ snapshot: next, source: "control", at: Date.now() }));
    const op: Operation = { scope: currentWorkspaceId(), attempts: 0, phone: state.workspace.phone === "ready", context, auth: state.auth.generation, deck: state.workspace.deckIntent, version: next.version, cancelled: false, listening: false, revision: "" };
    this.operation = op;
    op.unbindSession = this.store.resources.registerCleanup("session", () => this.externalStop(op));
    op.unbindLive = this.store.resources.registerCleanup("live", () => this.externalStop(op));
    this.store.dispatch(micChanged({ status: "permission" }));
    let requestingMicrophone = false;
    try {
      // A phone tap is not a user gesture in the desktop browser. Some browsers
      // leave resume() pending until the presenter interacts with that tab.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const running = fromPhone ? await Promise.race([
        warming,
        new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), 4000); }),
      ]) : await warming;
      clearTimeout(timer);
      if (!running || !this.valid(op)) throw new Error("Audio could not be resumed.");
      requestingMicrophone = !op.phone;
      const stream = op.phone
        ? await this.phone.takeStream((frame) => this.relayFrame(op, frame))
        : await this.environment.media();
      requestingMicrophone = false;
      if (!this.valid(op)) { for (const track of stream?.getTracks() ?? []) track.stop(); return; }
      op.stream = stream;
      const tracks = stream?.getTracks() ?? [];
      if (!op.phone && !tracks.length) return this.interruptMicrophone(op, "unavailable");
      for (const track of tracks) {
        if (op.phone) {
          // The phone handles source mute. A WebRTC interruption can also mute a remote track.
          track.onended = () => { if (this.valid(op)) this.hold("Phone audio stopped. Enable the phone microphone again.", true); };
        } else {
          if (track.readyState === "ended") return this.interruptMicrophone(op, "unavailable");
          if (track.muted || track.enabled === false) return this.interruptMicrophone(op, "muted");
          track.onmute = () => this.interruptMicrophone(op, "muted");
          track.onended = () => this.interruptMicrophone(op, "unavailable");
        }
        track.enabled = false;
      }
      // Our own beginLive invalidates previous streams. Keep session cleanup bound,
      // then rebind this operation's live cleanup immediately after that transition.
      op.unbindLive?.(); op.unbindLive = undefined;
      this.store.dispatch(micChanged({ status: "connecting" }));
      const transcriptId = state.live.presentationId === deck.id &&
        (state.workspace.mic.status === "held" || state.workspace.mic.status === "error") ?
        state.live.transcriptId ?? undefined : undefined;
      const connection = this.store.dispatch(connectLiveSession({
        presentationId: deck.id,
        snapshot: next,
        transcriptId,
      }));
      op.abort = connection.abort;
      if (!this.valid(op)) { connection.abort(); return; }
      op.unbindLive = this.store.resources.registerCleanup("live", () => this.externalStop(op));
      const session = await connection.unwrap();
      if (!this.valid(op)) return;
      op.sessionId = session.sessionId;
      // A replacement ticket must never extend the original microphone grant.
      op.deadline = Date.parse(session.expiresAt);
      op.expiry = setTimeout(() => {
        if (this.operation === op) this.hold("Session expired. Resume to continue.", true);
      }, Math.max(0, op.deadline - Date.now()));
      if (stream) {
        await context.audioWorklet.addModule("/audio/present-capture-worklet.mjs");
        if (!this.valid(op)) return;
        op.node = this.environment.worklet(context);
        op.source = context.createMediaStreamSource(stream);
        op.gain = context.createGain(); op.gain.gain.value = 0;
        op.node.port.onmessage = ({ data }) => this.message(op, data);
        op.node.onprocessorerror = () => { if (this.valid(op)) this.hold("Audio processing stopped. Start following again.", true); };
        op.source.connect(op.node); op.node.connect(op.gain); op.gain.connect(context.destination);
      }
      context.onstatechange = () => { if (this.valid(op) && op.listening && context.state !== "running") this.hold("Audio was paused by the browser. Resume when ready.", true); };
      if (context.state !== "running" || !this.valid(op)) throw new Error("Audio is not active.");
      for (const track of tracks) {
        // We disabled the track during connection. Only source mute matters here.
        if (!op.phone && track.muted) return this.interruptMicrophone(op, "muted");
        if (!op.phone && track.readyState === "ended") return this.interruptMicrophone(op, "unavailable");
        track.enabled = true;
      }
      op.listening = true;
      op.metrics = new FollowingMetrics(this.store.getState());
      if (!transcriptId) milestone("following_started");
      this.store.dispatch(micChanged({ status: "listening" })); this.sync();
    } catch (error: unknown) {
      if (!this.valid(op)) return;
      const issue = requestingMicrophone ? accessIssue(error) : undefined;
      this.dispose(op); void this.store.dispatch(stopLiveSession()); this.markHeld();
      this.store.dispatch(micChanged({
        status: "error", issue,
        error: issue ? microphoneIssues[issue].message : "Following could not start. Check microphone access and the live connection, then try again.",
      }));
    }
  }

  private retry(op: Operation) {
    if (op.retryTimer !== undefined) return;
    const { live } = this.store.getState();
    const delay = retryDelays[op.attempts];
    if (delay === undefined || !live.transcriptId || (!op.listening && !op.recovering)) {
      this.hold("Could not reconnect. Resume following when the connection is stable.", true);
      return;
    }
    clearTimeout(op.stable);
    op.metrics?.interrupted();
    op.recovering = true;
    op.listening = false;
    op.sessionId = undefined;
    for (const track of op.stream?.getTracks() ?? []) track.enabled = false;
    op.revision = "disconnected";
    op.node?.port.postMessage({ type: "revision", revision: op.revision, enabled: false });
    op.retryTimer = setTimeout(() => { void this.reconnect(op); }, delay);
    this.store.dispatch(micChanged({ status: "reconnecting" }));
  }

  private canReconnect(op: Operation) {
    if (!this.valid(op)) return false;
    const { workspace, live } = this.store.getState();
    const tracks = op.stream?.getTracks() ?? [];
    if (!workspace.snapshot || workspace.snapshot.held || !live.transcriptId ||
        workspace.deck?.id !== live.presentationId || op.context.state !== "running" ||
        (typeof document !== "undefined" && document.hidden) ||
        (op.phone && workspace.phone !== "streaming") ||
        tracks.some((track) => track.muted || track.readyState === "ended")) {
      this.hold("Following paused. Check your microphone and resume when ready.", true);
      return false;
    }
    return true;
  }

  private async reconnect(op: Operation) {
    if (!this.canReconnect(op)) return;
    const { workspace, live } = this.store.getState();
    op.attempts++;
    op.metrics?.retry();
    op.unbindLive?.();
    const connection = this.store.dispatch(connectLiveSession({
      presentationId: workspace.deck!.id,
      snapshot: workspace.snapshot!,
      transcriptId: live.transcriptId!,
      retry: true,
    }));
    op.retryTimer = undefined;
    op.abort = connection.abort;
    if (!this.valid(op)) { connection.abort(); return; }
    op.unbindLive = this.store.resources.registerCleanup("live", () => this.externalStop(op));
    const result = await connection;
    if (!this.valid(op) || !connectLiveSession.fulfilled.match(result) ||
        op.retryTimer !== undefined || !this.canReconnect(op)) return;
    op.sessionId = result.payload.sessionId;
    op.recovering = false;
    op.metrics?.resumed();
    for (const track of op.stream?.getTracks() ?? []) track.enabled = true;
    op.listening = true;
    op.stable = setTimeout(() => { op.attempts = 0; }, 30_000);
    this.store.dispatch(micChanged({ status: "listening" }));
    this.sync();
  }

  // The phone worklet already emits live PCM. Use the same session, slide
  // and credit gates as local capture, without decoding and resampling again.
  private relayFrame(op: Operation, buffer: ArrayBuffer) {
    if (!op.listening || op.cancelled || !op.phone || op.stream || buffer.byteLength !== 1600) return;
    const revision = op.revision;
    this.message(op, { type: "pcm", buffer, revision, time: op.context.currentTime });
    const samples = new Int16Array(buffer);
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const rms = Math.sqrt(energy / samples.length) / 32768;
    this.message(op, { type: "level", rms, revision });
  }

  private message(op: Operation, data: unknown) {
    if (!this.valid(op) || !op.listening || typeof data !== "object" || data === null) return;
    const value = data as { type?: string; revision?: string; buffer?: ArrayBuffer; time?: number; rms?: number };
    const state = this.store.getState(); const s = state.workspace.snapshot; const live = state.live;
    if (value.revision !== op.revision || !s || s.held || (live.status !== "ready" && live.status !== "updating") ||
        !live.acceptsAudio || live.held || live.presentationId !== state.workspace.deck?.id) return;
    if (value.type === "level" && typeof value.rms === "number" && Number.isFinite(value.rms)) {
      this.store.dispatch(micLevel(Math.min(1, Math.max(0, value.rms * 3))));
    }
    if (value.type === "pcm" && value.buffer instanceof ArrayBuffer && typeof value.time === "number") {
      const updating = live.status === "updating";
      try {
        if (op.context.currentTime - value.time > 0.2 || !sendLivePcm(this.store, value.buffer)) {
          op.metrics?.drop(value.buffer.byteLength, updating);
        }
      } catch {
        op.metrics?.drop(value.buffer.byteLength, updating);
        if (this.valid(op) && !op.recovering) this.hold("The connection could not keep up. Resume when it is stable.", true);
      }
    }
  }

  slideLoaded(version: number, position: number) {
    const metrics = this.operation?.metrics;
    if (!metrics) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.operation?.metrics === metrics && !document.hidden &&
          this.store.getState().workspace.snapshot?.version === version) metrics.shown(version, position);
    }));
  }

  sync() {
    this.phone.sync();
    const op = this.operation; if (!op) return;
    const state = this.store.getState(); const s = state.workspace.snapshot; const live = state.live;
    if (op.sessionId && live.session?.sessionId === op.sessionId &&
        (live.status === "ended" || live.status === "error")) {
      this.externalStop(op, live.status === "ended");
      return;
    }
    if (!this.valid(op)) return;
    op.metrics?.navigation(state);
    if (live.status === "closing") {
      for (const track of op.stream?.getTracks() ?? []) track.enabled = false;
    }
    if (live.status === "interrupted") { this.retry(op); return; }
    if (op.recovering) return;
    if (!op.listening && s?.version !== op.version) { this.hold("Following paused after navigation. Start again when ready.", true); return; }
    if ((!op.node && !(op.phone && op.listening)) || !s) return;
    const enabled = op.listening && (live.status === "ready" || live.status === "updating") &&
      live.acceptsAudio && !live.held && !s.held && live.presentationId === state.workspace.deck?.id;
    const revision = `${live.session?.sessionId ?? "none"}:${live.epoch}:${enabled}`;
    if (revision !== op.revision) {
      op.revision = revision;
      op.node?.port.postMessage({ type: "revision", revision, enabled });
      if (!enabled) this.store.dispatch(micLevel(0));
    }
  }

  hold(message?: string, closeTransport = false, issue?: MicrophoneIssue) {
    const pending = this.operation && !this.operation.listening;
    if (this.operation) this.dispose(this.operation);
    const { workspace, live } = this.store.getState();
    if (closeTransport || workspace.phone !== "computer" || pending || live.status !== "ready") {
      void this.store.dispatch(stopLiveSession());
    }
    this.markHeld();
    this.store.dispatch(micChanged({ status: "held", error: message, issue }));
  }
  stop(graceful = true) {
    if (this.operation) this.dispose(this.operation, true, graceful);
    this.phone.stop();
    void this.store.dispatch(finishLiveSession({ graceful }));
    this.markHeld();
    this.store.dispatch(micChanged({ status: "off" }));
  }
}
