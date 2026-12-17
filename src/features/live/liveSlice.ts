import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { LiveEvent, LiveSessionMetadata, NavigationProposal } from "./liveTypes";

export interface LiveState {
  status: "idle" | "connecting" | "ready" | "updating" | "stopping" | "ended" | "error";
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
  error: string | null;
}
const initialState: LiveState = {
  status: "idle", session: null, transcriptId: null, presentationId: null, epoch: null, generation: 0, version: 0,
  held: true, acceptsAudio: false, transcriptSeq: 0, publishedSeq: 0,
  interim: "", segments: [], proposal: null, error: null,
};
const slice = createSlice({
  name: "live",
  initialState,
  reducers: {
    livePreparing: (state, action: PayloadAction<string>) => ({
      ...initialState,
      transcriptId: state.presentationId === action.payload ? state.transcriptId : null,
      presentationId: action.payload,
      status: "connecting" as const,
    }),
    liveConnecting(state, action: PayloadAction<{ session: LiveSessionMetadata; presentationId: string }>) {
      const transcriptId = action.payload.session.transcriptId ?? state.transcriptId;
      Object.assign(state, initialState, { status: "connecting", session: action.payload.session, transcriptId, presentationId: action.payload.presentationId });
    },
    liveUpdating(state) { state.status = "updating"; state.acceptsAudio = false; state.proposal = null; },
    liveStopping(state) { state.status = "stopping"; state.acceptsAudio = false; state.proposal = null; },
    liveEventReceived(state, action: PayloadAction<{ event: LiveEvent; at: number }>) {
      const { event, at } = action.payload;
      const stopping = state.status === "stopping";
      const wasHeld = state.held;
      state.epoch = event.epoch;
      state.generation = event.generation;
      state.version = event.version;
      state.held = event.held;
      state.acceptsAudio = !stopping && event.acceptsAudio;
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
        if (!stopping) state.status = "ended";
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
export const { livePreparing, liveConnecting, liveUpdating, liveStopping, liveEventReceived, liveFailed, liveStopped, liveReset, transcriptFinished } = slice.actions;
export const liveReducer = slice.reducer;
