import type { AppStore } from "@/store/store";
import { request } from "@/lib/api/request";
import { unwrapData } from "@/lib/api/responseHelpers";
import { phoneChanged, type PhoneStatus } from "@/features/workspace/workspaceSlice";
import { MicLink } from "./MicLink";

export function canStart(status: PhoneStatus) {
  return status === "computer" || status === "ready";
}

export class PhoneMicHost {
  code = "";
  expiresAt = 0;
  private link?: MicLink;
  private attempt?: AbortController;
  private release?: () => void;
  private deck?: number;
  private watching?: ReturnType<typeof setInterval>;
  private run = 0;

  constructor(private store: AppStore, private interrupt: (reason: string) => void) {}

  private set(status: PhoneStatus) { this.store.dispatch(phoneChanged(status)); }
  private get status() { return this.store.getState().workspace.phone; }

  sync() {
    if (this.deck !== undefined && this.deck !== this.store.getState().workspace.deckIntent) this.disconnect();
  }

  async pair() {
    const { workspace, auth } = this.store.getState();
    if (!auth.accessToken || !workspace.deck || !["off", "held", "error"].includes(workspace.mic.status)) return;
    this.disconnect();
    const attempt = this.attempt = new AbortController();
    this.deck = workspace.deckIntent;
    const runtime = this.store.resources;
    this.release = runtime.registerCleanup("session", () => this.disconnect());
    this.set("pairing");
    try {
      const result = await request({ url: "/v1/phone-mics", method: "POST", data: {} }, {
        signal: attempt.signal, dispatch: this.store.dispatch, extra: runtime,
      });
      if (attempt.signal.aborted) return;
      const data = unwrapData<{ ticket: string; expiresAt: string }>(result.data);
      if (!runtime.origin || !data || !/^[a-f0-9]{64}$/.test(data.ticket) ||
          !Number.isFinite(Date.parse(data.expiresAt))) return this.lost();
      this.expiresAt = Date.parse(data.expiresAt);
      this.link = new MicLink("host", data.ticket, runtime.origin, runtime.socketFactory, {
        event: (type, value) => this.event(type, value), lost: this.lost,
      });
    } catch { if (!attempt.signal.aborted) this.lost(); }
  }

  private event(type: string, value: string) {
    if (type === "waiting" || type === "confirm") {
      this.code = value;
      this.set(type);
    } else if (type === "approved") {
      this.code = "";
      this.set("linking");
    } else if (type === "connected") {
      if (this.status === "linking") this.set("paused");
    } else if (type === "ready" && ["paused", "linking"].includes(this.status)) {
      this.set("ready");
    } else if (type === "streaming" && this.status === "starting") {
      this.set("streaming");
    } else if (type === "paused") {
      this.cancelRun();
      this.set("paused");
      this.interrupt("The phone microphone paused. Enable it on the phone to resume.");
    }
  }

  approve() {
    if (this.status !== "confirm") return;
    this.set("linking");
    this.link?.send("approve");
  }

  private lost = () => {
    this.disconnect(true);
    this.interrupt("The phone disconnected. Pair it again or select this computer.");
  };

  private cancelRun() {
    this.run++;
    clearInterval(this.watching);
  }

  disconnect(lost = false) {
    this.cancelRun();
    this.deck = undefined;
    this.attempt?.abort();
    this.release?.();
    this.release = undefined;
    this.link?.close();
    this.link = undefined;
    this.code = "";
    this.expiresAt = 0;
    if (this.status !== "computer") this.set(lost ? "lost" : "computer");
  }

  hold() {
    this.cancelRun();
    if (["ready", "starting", "streaming"].includes(this.status)) {
      this.set("paused");
      this.link?.send("hold");
    }
  }

  async takeStream() {
    const link = this.link;
    if (this.status !== "ready" || !link) throw new Error("Enable the phone microphone.");
    const run = ++this.run;
    this.set("starting");
    let count = await link.packets();
    if (this.run !== run) throw new Error("Cancelled");
    link.send("start");
    // Require new packets even on Resume. A quiet room still sends audio packets.
    const until = Date.now() + 8000;
    while (this.run === run && Date.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const packets = await link.packets();
      if (this.run !== run) break;
      const track = link.track;
      if (this.store.getState().workspace.phone === "streaming" &&
          track?.readyState === "live" && !track.muted && packets > count) {
        count = packets;
        let last = Date.now();
        this.watching = setInterval(() => {
          if (Date.now() - last > 6000) {
            this.hold();
            this.interrupt("Phone audio stopped. Enable the phone microphone to resume.");
            return;
          }
          void link.packets().then((next) => {
            if (next > count) { count = next; last = Date.now(); }
          }).catch(() => { if (this.run === run) this.lost(); });
        }, 1000);
        return new MediaStream([track.clone()]);
      }
    }
    throw new Error("No phone audio.");
  }
}
