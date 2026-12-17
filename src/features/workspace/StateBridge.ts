import type { AppStore, RootState } from "@/store/store";
import type { PresentationSlide } from "@/features/presentations/presentationTypes";
import { updateLiveSnapshot, stopLiveSession } from "@/features/live/liveThunks";
import { proposalSnapshot } from "./navigationHelpers";
import { micChanged, proposalHandled, snapshotChanged } from "./workspaceSlice";

const cooldownMs = 1500;
// A backgrounded browser can run its timer much later than scheduled.
const maxTimerDelayMs = 500;

// One latest snapshot is read from Redux when the server becomes ready again.
export class StateBridge {
  private unsubscribe?: () => void;
  private busy = false;
  private pending?: {
    timer: ReturnType<typeof setTimeout>;
    current: (state: RootState) => boolean;
  };
  private slides: PresentationSlide[] = [];
  constructor(private store: AppStore) {}
  setSlides(slides: PresentationSlide[]) { this.slides = slides; this.sync(); }
  attach() { this.unsubscribe?.(); this.unsubscribe = this.store.subscribe(() => this.sync()); this.sync(); }
  detach() { this.cancelPending(); this.unsubscribe?.(); this.unsubscribe = undefined; }

  private cancelPending() {
    if (this.pending) clearTimeout(this.pending.timer);
    this.pending = undefined;
  }

  private defer({ auth, workspace, live }: RootState, due: number, wait: number) {
    const { generation: authGeneration } = auth;
    const { snapshot, deckIntent } = workspace;
    const { epoch, generation, publishedSeq, proposal, session } = live;
    const timer = setTimeout(() => {
      if (this.pending?.timer !== timer) return;
      if (Date.now() > due + maxTimerDelayMs) this.cancelPending();
      else this.sync(true);
    }, wait);
    this.pending = {
      timer,
      current: (state) => state.auth.generation === authGeneration &&
        state.workspace.snapshot === snapshot && state.workspace.deckIntent === deckIntent &&
        state.live.session === session && state.live.epoch === epoch && state.live.generation === generation &&
        state.live.publishedSeq === publishedSeq && state.live.proposal === proposal,
    };
  }

  sync(release = false) {
    if (this.busy) return;
    this.busy = true;
    try {
      let state = this.store.getState();
      const { workspace: w, live } = state;
      const s = w.snapshot;
      const session = live.session?.sessionId;
      const active = state.auth.accessToken && s && !s.held && w.deck?.id === live.presentationId &&
        w.mic.status === "listening" && live.status === "ready" && !live.held &&
        live.epoch && live.version === s.version && live.generation > 0;
      if (this.pending && (!active || !this.pending.current(state))) this.cancelPending();
      const fresh = w.handledSession !== session || live.publishedSeq > w.handledSequence;
      if (session && live.proposal && (fresh || (release && this.pending))) {
        this.cancelPending();
        if (fresh) this.store.dispatch(proposalHandled({ session, sequence: live.publishedSeq }));
        if (active && s && live.session && Date.parse(live.session.expiresAt) > Date.now()) {
          const now = Date.now();
          const due = Math.max(w.lastManualAt, w.lastAutoAt) + cooldownMs;
          const next = proposalSnapshot(s, live.proposal, this.slides);
          if (next !== s) {
            if (now < due) this.defer(state, due, due - now);
            else this.store.dispatch(snapshotChanged({ snapshot: next, source: "auto", at: now }));
          }
        }
      }
      state = this.store.getState();
      const current = state.workspace.snapshot;
      if (current && state.workspace.deck?.id === state.live.presentationId &&
          state.live.status === "ready" && state.live.version < current.version && this.store.resources.live) {
        try { updateLiveSnapshot(this.store, current); }
        catch {
          void this.store.dispatch(stopLiveSession());
          if (!current.held) this.store.dispatch(snapshotChanged({ snapshot: { ...current, held: true, version: current.version + 1 }, source: "control", at: Date.now() }));
          this.store.dispatch(micChanged({ status: "error", error: "The live connection ended. Start following again when ready." }));
        }
      }
    } finally { this.busy = false; }
  }
}
