import type { LiveEvent, LiveHandle, LiveSessionMetadata, LiveSessionResponse, NavigationSnapshot } from "./liveTypes";
import { parseLiveEvent, validSnapshot } from "./liveValidationHelpers";

const MAX_BUFFERED_AUDIO_BYTES = 6400;
const AUDIO_BACKLOG_LIMIT_MS = 2000;
const SERVER_CLOSE_GRACE_MS = 500;
const STOP_CLOSE_TIMEOUT_MS = 7000;
const CONNECTION_ENDED = "The live connection ended. Resume following when ready.";
const TRANSCRIPT_SAVE_FAILED = "Transcript saving stopped. Download the saved text, select Stop, then start a new session.";
const TRANSCRIPTION_UNAVAILABLE = "Speech recognition is unavailable. Resume following to try again.";

function closeMessage(code: number, reason: string): string {
  if (code === 1000 && reason === "presentation unavailable") {
    return "The server could not access this presentation. Reopen it and try again.";
  }
  if (code === 1008 && reason === "audio rate exceeded") {
    return "The server received audio too quickly. Resume following when ready.";
  }
  if (code === 1008 && reason === "input queue exceeded") {
    return "The server could not keep up with the audio. Resume following when ready.";
  }
  if (code === 1008 && reason === "invalid or premature audio") {
    return "The server could not accept the audio stream. Resume following when ready.";
  }
  if (code === 1011 && reason === "transcription unavailable") {
    return TRANSCRIPTION_UNAVAILABLE;
  }
  if (code === 1011 && reason === "transcript saving unavailable") return TRANSCRIPT_SAVE_FAILED;
  return CONNECTION_ENDED;
}

export interface LiveCallbacks {
  active(): boolean;
  event(event: LiveEvent): void;
  error(message: string, transient?: boolean): void;
  ended(): void;
}

export class LiveClient implements LiveHandle {
  readonly metadata: LiveSessionMetadata;
  private ticket?: string;
  private snapshot: NavigationSnapshot;
  private socket?: WebSocket;
  private epoch?: string;
  private generation = 0;
  private lastFinal = 0;
  private lastPublished = 0;
  private ready = false;
  private streaming = false;
  private errorTimer?: ReturnType<typeof setTimeout>;
  private awaitingAck = false;
  private closed = false;
  private serverEnded = false;
  private authSent = false;
  private audioBlockedAt?: number;
  private timer?: ReturnType<typeof setTimeout>;
  private expiry?: ReturnType<typeof setTimeout>;
  private stopTimer?: ReturnType<typeof setTimeout>;
  private finishing?: { promise: Promise<void>; resolve: () => void; error?: string };
  private resolve?: (value: LiveSessionMetadata) => void;
  private reject?: (error: Error) => void;

  constructor(
    session: LiveSessionResponse,
    snapshot: NavigationSnapshot,
    private origin: string,
    private factory: (url: string) => WebSocket,
    private callbacks: LiveCallbacks,
  ) {
    const { ticket, ...metadata } = session;
    this.ticket = ticket;
    this.metadata = metadata;
    this.snapshot = structuredClone(snapshot);
  }

  connect(): Promise<LiveSessionMetadata> {
    return new Promise((resolve, reject) => {
      if (this.closed || !this.callbacks.active() || Date.parse(this.metadata.expiresAt) <= Date.now()) {
        reject(new Error("The live connection is no longer active.")); return;
      }
      this.resolve = resolve; this.reject = reject;
      const url = new URL(this.metadata.wsPath, this.origin);
      if (url.origin !== this.origin || url.search || url.hash || url.username || url.password ||
          url.pathname !== `/v1/live-sessions/${this.metadata.sessionId}/stream` || !validSnapshot(this.snapshot)) {
        this.fail("Invalid live connection configuration."); return;
      }
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      try { this.socket = this.factory(url.toString()); }
      catch { this.fail("The live connection could not be opened."); return; }
      this.timeout(Math.min(10_000, Date.parse(this.metadata.ticketExpiresAt) - Date.now()));
      this.socket.onopen = () => {
        if (!this.callbacks.active() || Date.parse(this.metadata.ticketExpiresAt) <= Date.now()) {
          this.fail("The live ticket expired."); return;
        }
        try {
          // Sent immediately on open, never in a URL or Redux result.
          this.socket!.send(JSON.stringify({ type: "auth", ticket: this.ticket, snapshot: this.snapshot }));
          this.ticket = undefined;
          this.authSent = true;
          this.timeout(20_000);
        } catch { this.fail("Live authentication could not be sent."); }
      };
      this.socket.onmessage = (event) => this.receive(event.data);
      this.socket.onerror = () => this.awaitClose();
      this.socket.onclose = ({ code, reason }) => {
        if (this.finishing && code === 1000 && !this.finishing.error) this.close();
        else {
          const transient = code === 1011 && reason === "slow consumer" ||
            (!this.serverEnded && (code === 1006 || code === 1012 || code === 1013 ||
              (code === 1008 && reason === "input queue exceeded")));
          this.fail(this.finishing?.error ?? closeMessage(code, reason), transient);
        }
      };
      this.expiry = setTimeout(() => {
        if (!this.closed && !this.finishing && this.callbacks.active()) this.callbacks.ended();
        this.close();
      }, Math.max(0, Date.parse(this.metadata.expiresAt) - Date.now()));
    });
  }

  private awaitClose() {
    // Wait for the close reason. Policy failures must never trigger a retry.
    if (!this.serverEnded && !this.finishing && !this.errorTimer) {
      this.errorTimer = setTimeout(() => this.fail(CONNECTION_ENDED, true), SERVER_CLOSE_GRACE_MS);
    }
  }

  private timeout(milliseconds: number) {
    if (this.timer) clearTimeout(this.timer);
    const remaining = Date.parse(this.metadata.expiresAt) - Date.now();
    this.timer = setTimeout(() => this.fail("Live readiness timed out.", true), Math.max(0, Math.min(milliseconds, remaining)));
  }

  private usable() {
    if (this.closed) return false;
    if (!this.callbacks.active()) { this.close(); return false; }
    if (Date.parse(this.metadata.expiresAt) <= Date.now()) {
      if (!this.finishing) this.callbacks.ended();
      this.close(); return false;
    }
    return true;
  }

  private receive(data: unknown) {
    if (this.serverEnded || !this.usable()) return;
    const event = parseLiveEvent(data);
    if (!event) { this.fail("The live server sent an invalid event."); return; }
    if (event.sessionId !== this.metadata.sessionId || (this.epoch && event.epoch !== this.epoch)) return;
    // Credits belong to the live session, regardless of which slide is active.
    const creditLimit = event.type === "error" && event.code === "insufficient_credits" &&
      !event.acceptsAudio;
    // Save warnings describe the whole transcript, including during a state change or Stop.
    if (event.type === "error" && event.code === "transcript_save_failed" &&
        (event.acceptsAudio || event.held || this.finishing) && this.epoch) {
      this.callbacks.event(event);
      return;
    }
    if (!creditLimit && event.version !== this.snapshot.version) return;
    if (!this.epoch) {
      if (!["ready", "error", "ended"].includes(event.type)) { this.fail("Live readiness is required."); return; }
      this.epoch = event.epoch;
      if (event.type === "error" || event.type === "ended") this.generation = event.generation;
    }
    if (event.type === "stateAck") {
      if (!this.awaitingAck || event.generation !== this.generation + 1 || event.acceptsAudio) return;
      this.generation = event.generation;
      this.awaitingAck = false;
      this.callbacks.event(event);
      return;
    }
    if (event.type === "ready") {
      if (this.awaitingAck || (this.generation !== 0 && event.generation !== this.generation) ||
          event.held !== this.snapshot.held || event.acceptsAudio !== !event.held) return;
      this.generation = event.generation; this.ready = true; this.streaming = event.acceptsAudio;
      if (this.timer) clearTimeout(this.timer);
      this.callbacks.event(event);
      this.resolve?.(this.metadata); this.resolve = undefined; this.reject = undefined;
      return;
    }
    if (!creditLimit && event.generation !== this.generation) return;
    if (event.type === "transcript") {
      if (!this.ready || this.snapshot.held || event.transcriptSeq < this.lastFinal) return;
      if (event.isFinal) {
        if (event.transcriptSeq <= this.lastFinal) return;
        this.lastFinal = event.transcriptSeq;
      }
    }
    if (event.type === "proposal") {
      if (this.finishing || !this.ready || this.snapshot.held || event.transcriptSeq <= this.lastPublished) return;
      // A valid active result can precede newer pending speech: do not compare to lastFinal.
      this.lastPublished = event.transcriptSeq;
    }
    if (event.type === "error" && !event.acceptsAudio) {
      const message = creditLimit ? "Not enough credits to keep following." :
        event.code === "transcription_unavailable" ? TRANSCRIPTION_UNAVAILABLE :
        event.code === "transcript_save_failed" ? TRANSCRIPT_SAVE_FAILED : CONNECTION_ENDED;
      if (creditLimit) this.callbacks.event(event);
      if (this.finishing) {
        this.finishing.error = message;
        return;
      }
      this.serverEnded = true;
      this.ready = false;
      this.fail(message);
      return;
    }
    if (event.type === "ended") {
      this.serverEnded = true;
      this.ready = false; this.streaming = false;
      this.clearTimers();
      // The server sends the close frame with its reason after this event.
      if (!this.finishing) this.timer = setTimeout(() => this.fail(CONNECTION_ENDED), SERVER_CLOSE_GRACE_MS);
    }
    this.callbacks.event(event);
  }

  updateSnapshot(snapshot: NavigationSnapshot) {
    if (!this.usable() || this.finishing || !this.ready || !this.socket || !validSnapshot(snapshot) ||
        snapshot.version <= this.snapshot.version) throw new Error("A ready session and increasing valid snapshot are required.");
    if (this.socket.readyState !== 1) { this.awaitClose(); return; }
    this.ready = false; this.awaitingAck = true; this.snapshot = structuredClone(snapshot);
    // State and PCM share a FIFO socket. Only an already open stream can continue.
    this.streaming = this.streaming && !snapshot.held;
    try { this.socket.send(JSON.stringify({ type: "state", snapshot: this.snapshot })); }
    catch { this.fail(CONNECTION_ENDED, true); return; }
    this.timeout(20_000);
  }

  sendPcm(data: ArrayBuffer | Uint8Array) {
    if (!this.usable() || this.finishing || !this.streaming || this.snapshot.held || !this.socket) throw new Error("Audio is not currently accepted.");
    // The native socket can start closing before it delivers the close event.
    if (this.socket.readyState !== 1) { this.awaitClose(); return false; }
    if (!(data instanceof ArrayBuffer) && !(data instanceof Uint8Array)) throw new Error("PCM bytes are required.");
    const length = data.byteLength;
    if (!length || length > 3200 || length % 2) throw new Error("Audio must be nonempty PCM16 frames of at most 3200 bytes.");
    if (this.socket.bufferedAmount + length > MAX_BUFFERED_AUDIO_BYTES) {
      const now = performance.now();
      this.audioBlockedAt ??= now;
      if (now - this.audioBlockedAt >= AUDIO_BACKLOG_LIMIT_MS) {
        this.fail("The connection could not keep up with the audio. Resume following when ready.", true);
        throw new Error("Audio buffer exceeded.");
      }
      // Drop the current audio frame. Sending it later would replay old speech.
      return false;
    }
    this.audioBlockedAt = undefined;
    const bytes = data instanceof ArrayBuffer ? data.slice(0) : Uint8Array.from(data).buffer;
    try { this.socket.send(bytes); }
    catch {
      this.fail(CONNECTION_ENDED, true);
      return false;
    }
    return true;
  }

  finish(): Promise<void> {
    if (this.finishing) return this.finishing.promise;
    if (!this.usable() || !this.socket || this.socket.readyState !== 1 || !this.authSent) {
      this.close();
      return Promise.resolve();
    }
    let resolve!: () => void;
    const promise = new Promise<void>((done) => { resolve = done; });
    this.finishing = { promise, resolve };
    if (this.timer) clearTimeout(this.timer);
    this.stopTimer = setTimeout(() => {
      this.fail(this.finishing?.error ?? "The live connection could not finish saving the last words.");
    }, STOP_CLOSE_TIMEOUT_MS);
    if (!this.serverEnded) {
      try { this.socket.send(JSON.stringify({ type: "stop" })); }
      catch { this.close(); }
    }
    return promise;
  }

  private clearTimers() {
    if (this.errorTimer) clearTimeout(this.errorTimer);
    if (this.timer) clearTimeout(this.timer);
    if (this.expiry) clearTimeout(this.expiry);
  }
  private fail(message: string, transient = false) {
    if (this.closed) return;
    this.reject?.(new Error(message)); this.reject = undefined;
    if (this.callbacks.active()) this.callbacks.error(message, transient && !this.finishing);
    this.close();
  }
  close() {
    if (this.closed) return;
    this.closed = true; this.ready = false; this.ticket = undefined; this.clearTimers();
    if (this.stopTimer) clearTimeout(this.stopTimer);
    this.finishing?.resolve();
    this.reject?.(new Error("The live connection ended.")); this.reject = undefined;
    if (this.socket) {
      this.socket.onopen = null; this.socket.onmessage = null;
      this.socket.onerror = null; this.socket.onclose = null;
      try { this.socket.close(1000, "Session ended"); } catch { /* Already closed. */ }
    }
  }
}
