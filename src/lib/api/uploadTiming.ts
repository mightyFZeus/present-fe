import type { AxiosProgressEvent } from "axios";

export interface BrowserUploadTiming {
  browserSendMs: number | null;
  browserWaitMs: number | null;
  browserTotalMs: number;
}

// One clock per HTTP attempt. Axios can throttle progress callbacks, so use
// the native event time when it shares the performance clock's time origin.
export function startUploadTimer() {
  const start = performance.now();
  let sent: number | undefined;
  return {
    progress({ loaded, total, event }: AxiosProgressEvent) {
      if (sent !== undefined || !total || loaded !== total) return;
      const now = performance.now();
      const stamp = event?.timeStamp;
      sent = stamp >= start && stamp <= now ? stamp : now;
    },
    sentAt(stamp: number) {
      if (stamp >= start && stamp <= performance.now()) sent = stamp;
    },
    finish(): BrowserUploadTiming {
      const browserTotalMs = Math.round(performance.now() - start);
      const browserSendMs = sent === undefined ? null : Math.round(sent - start);
      return {
        browserSendMs,
        browserWaitMs: browserSendMs === null ? null : browserTotalMs - browserSendMs,
        browserTotalMs,
      };
    },
  };
}
