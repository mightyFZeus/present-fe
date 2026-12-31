import type { RootState } from "@/store/store";

type Counters = Record<string, number | boolean>;
type Report = (detail: { type: string; atMs: number; [field: string]: string | number | boolean }) => void;

// Browser-local observations only. Rehearsals can subscribe without recording
// speech, account identifiers, deck content, credentials or a persistent history.
function report(detail: Parameters<Report>[0]) {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent("klydie:following", { detail }));
  }
}

export class FollowingMetrics {
  private readonly start = performance.now();
  private interruption?: number;
  private lastAuto?: number;
  private pending?: { version: number; automatic: boolean; finalAt?: number };
  private version: number;
  private autoAt: number;
  private manualAt: number;
  private interruptions = 0;
  private offlineMs = 0;
  private attempts = 0;
  private recovered = 0;
  private droppedMs = 0;
  private transitionDroppedMs = 0;
  private automatic = 0;
  private manual = 0;
  private quickCorrections = 0;

  constructor(state: RootState, private emit: Report = report) {
    this.version = state.workspace.snapshot!.version;
    this.autoAt = state.workspace.lastAutoAt;
    this.manualAt = state.workspace.lastManualAt;
    this.event("start");
  }

  private event(type: string, fields: Counters = {}) {
    this.emit({ type, atMs: type === "start" ? 0 : Math.round(performance.now() - this.start), ...fields });
  }

  drop(bytes: number, updating: boolean) {
    const ms = bytes / 32; // mono PCM16 at 16 kHz
    this.droppedMs += ms;
    if (updating) this.transitionDroppedMs += ms;
  }

  interrupted() {
    if (this.interruption !== undefined) return;
    this.interruption = performance.now();
    this.interruptions++;
    this.event("interrupted");
  }

  retry() { this.attempts++; }

  resumed() {
    if (this.interruption === undefined) return;
    this.offlineMs += performance.now() - this.interruption;
    this.interruption = undefined;
    this.recovered++;
    this.event("resumed");
  }

  navigation({ workspace, live }: RootState) {
    const version = workspace.snapshot?.version;
    if (!version || version === this.version) return;
    this.version = version;
    const automatic = workspace.lastAutoAt !== this.autoAt;
    const manual = workspace.lastManualAt !== this.manualAt;
    this.autoAt = workspace.lastAutoAt;
    this.manualAt = workspace.lastManualAt;
    if (!automatic && !manual) return;
    const finalAt = automatic ? live.segments.find((item) => item.sequence === live.publishedSeq)?.at : undefined;
    this.pending = { version, automatic, finalAt };
  }

  // A loaded slide with a paint opportunity is a local proxy for audience display.
  shown(version: number, slide: number) {
    if (this.pending?.version !== version) return;
    const { automatic, finalAt } = this.pending;
    this.pending = undefined;
    const now = performance.now();
    if (automatic) {
      this.automatic++;
      this.lastAuto = now;
    } else {
      this.manual++;
      if (this.lastAuto !== undefined && now - this.lastAuto <= 3000) this.quickCorrections++;
      this.lastAuto = undefined;
    }
    this.event(automatic ? "auto" : "manual", {
      slide, ...(finalAt === undefined ? {} : { finalToDisplayMs: Math.max(0, Date.now() - finalAt) }),
    });
  }

  finish(completed: boolean) {
    const pending = this.interruption === undefined ? 0 : performance.now() - this.interruption;
    this.event("end", {
      completed, uninterrupted: completed && this.interruptions === 0,
      interruptions: this.interruptions, attempts: this.attempts, recovered: this.recovered,
      offlineMs: Math.round(this.offlineMs + pending), droppedMs: this.droppedMs,
      transitionDroppedMs: this.transitionDroppedMs, automatic: this.automatic,
      manual: this.manual, quickCorrections: this.quickCorrections,
    });
  }
}
