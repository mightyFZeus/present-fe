import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { LiveEvent, LiveSessionMetadata, NavigationProposal } from "./liveTypes";

export interface LiveState {
  status: "closing" | "interrupted" | "idle" | "connecting" | "ready" | "updating" | "stopping" | "ended" | "error";
  session: LiveSessionMetadata | null;
  transcriptId: string | null;
  presentationId: string | null;
  epoch: string | null;
  generation: number;
  version: number;
  held: boolean;
  acceptsAudio: boolean;
  transcriptSeq: number;
  publishedSeq: number;
  interim: string;
  segments: { text: string; sequence: number; at: number }[];
  proposal: NavigationProposal | null;
  saveWarning: boolean;
  error: string | null;
}
const initialState: LiveState = {
  status: "idle", session: null, transcriptId: null, presentationId: null, epoch: null, generation: 0, version: 0,
  held: true, acceptsAudio: false, transcriptSeq: 0, publishedSeq: 0,
  saveWarning: false, interim: "", segments: [], proposal: null, error: null,
};
const slice = createSlice({
  name: "live",
  initialState,
  reducers: {
    livePreparing: (state, action: PayloadAction<string>) => ({
      ...initialState,
      saveWarning: state.presentationId === action.payload && !!state.transcriptId && state.saveWarning,
      transcriptId: state.presentationId === action.payload ? state.transcriptId : null,
      presentationId: action.payload,
      status: "connecting" as const,
    }),
    liveConnecting(state, action: PayloadAction<{ session: LiveSessionMetadata; presentationId: string }>) {
      const transcriptId = action.payload.session.transcriptId ?? state.transcriptId;
      Object.assign(state, initialState, { saveWarning: state.saveWarning && transcriptId === state.transcriptId, status: "connecting", session: action.payload.session, transcriptId, presentationId: action.payload.presentationId });
    },
    liveUpdating(state, action: PayloadAction<boolean>) {
      state.status = "updating";
      state.acceptsAudio = state.acceptsAudio && !action.payload;
      state.proposal = null;
    },
    liveInterrupted(state) {
      state.status = "interrupted";
      state.acceptsAudio = false;
      state.proposal = null;
      state.interim = "";
    },
    liveStopping(state) { state.status = "stopping"; state.acceptsAudio = false; state.proposal = null; },
    liveEventReceived(state, action: PayloadAction<{ event: LiveEvent; at: number }>) {
      const { event, at } = action.payload;
      if (event.type === "error" && event.code === "transcript_save_failed") {
        state.saveWarning = true;
        return;
      }
      const stopping = state.status === "stopping";
      const wasHeld = state.held;
      state.epoch = event.epoch;
      state.generation = event.generation;
      state.version = event.version;
      state.held = event.held;
      state.acceptsAudio = !stopping && (event.acceptsAudio ||
        (event.type === "stateAck" && !event.held && !wasHeld && state.acceptsAudio));
      if (event.type === "ready" && !stopping) state.status = "ready";
      if (event.type === "stateAck") {
        if (!stopping) state.status = "updating";
        if (wasHeld || event.held) {
          state.interim = ""; state.segments = [];
        }
        state.proposal = null;
      }
      if (event.type === "transcript") {
        state.transcriptSeq = Math.max(state.transcriptSeq, event.transcriptSeq);
        if (event.isFinal && event.text) {
          state.interim = "";
          state.segments.push({ text: event.text, sequence: event.transcriptSeq, at });
          state.segments = state.segments.filter((item) => at - item.at <= 20_000).slice(-64);
          while (state.segments.length > 1 &&
              new TextEncoder().encode(state.segments.map((item) => item.text).join(" ")).length > 6000) {
            state.segments.shift();
          }
        } else state.interim = event.text ?? "";
      }
      if (event.type === "proposal" && event.proposal) {
        state.proposal = event.proposal;
        state.publishedSeq = event.transcriptSeq;
      }
      if (event.type === "error") {
        state.proposal = null;
        state.error = event.message ?? "Live session error.";
      }
      if (event.type === "ended") {
        // Disable audio immediately. A resumable connection waits briefly for
        // the transport close code to distinguish overload from a final stop.
        if (!stopping) state.status = state.transcriptId ? "closing" : "ended";
        state.proposal = null;
        state.acceptsAudio = false;
        state.error = null;
      }
    },
    liveFailed(state, action: PayloadAction<string>) {
      state.status = "error"; state.acceptsAudio = false; state.error = action.payload;
    },
    liveStopped(state) {
      state.status = "ended";
      state.acceptsAudio = false;
      state.proposal = null;
      state.error = null;
    },
    transcriptFinished(state) { state.transcriptId = null; },
    liveReset: () => initialState,
  },
});
export const { liveInterrupted, livePreparing, liveConnecting, liveUpdating, liveStopping, liveEventReceived, liveFailed, liveStopped, liveReset, transcriptFinished } = slice.actions;
export const liveReducer = slice.reducer;
