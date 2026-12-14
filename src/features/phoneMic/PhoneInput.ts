import { getApiOrigin } from "@/lib/api/axiosClient";
import { MicLink } from "./MicLink";

export interface PhoneState {
  status: "idle" | "pairing" | "confirm" | "linking" | "paused" | "permission" | "ready" | "streaming";
  challenge?: string;
  message?: string;
  inputs?: MediaDeviceInfo[];
  selected?: string;
}

export class PhoneInput {
  private state: PhoneState = { status: "idle" };
  private link?: MicLink;
  private stream?: MediaStream;
  private context?: AudioContext;
  private wake?: WakeLockSentinel;
  private run = 0;
  private frame = 0;
  private preferredInput = "";

  private meter: HTMLMeterElement | null = null;
  attachMeter = (element: HTMLMeterElement | null) => { this.meter = element; };

  constructor(private render: (state: PhoneState) => void) {}

  private set(state: PhoneState) {
    this.state = state;
    this.render(state);
  }

  pair(code: string) {
    const origin = getApiOrigin();
    if (!origin || !/^\d{6}$/.test(code)) return this.disconnect("Enter a valid six-digit code.");
    if (!window.isSecureContext || !navigator.mediaDevices || !window.RTCPeerConnection) {
      return this.disconnect("Open the secure Prezntly link in a browser that supports microphone access.");
    }
    this.disconnect();
    this.set({ status: "pairing" });
    try {
      this.link = new MicLink("phone", code, origin, (url) => new WebSocket(url), {
        event: (type, value) => this.event(type, value),
        lost: () => this.disconnect("Connection ended. Get a new code on the presentation device and try again."),
      });
      document.addEventListener("visibilitychange", this.visibility);
    } catch {
      this.disconnect("The phone cannot connect. Try again on the same Wi-Fi network.");
    }
  }

  private event(type: string, value: string) {
    switch (type) {
      case "confirm": this.set({ status: "confirm", challenge: value }); break;
      case "approved": this.set({ status: "linking" }); break;
      case "connected": this.set({ status: "paused" }); break;
      case "start": void this.transmit(); break;
      case "hold": this.pause("Following is on hold. Enable the microphone to resume."); break;
    }
  }

  private async transmit() {
    const track = this.stream?.getAudioTracks()[0];
    const link = this.link;
    if (!link) return;
    if (!track || this.state.status !== "ready" || track.readyState !== "live" || track.muted) {
      this.pause("Enable your microphone before you start Following.");
      return;
    }
    const run = this.run;
    if (await link.transmit(track) && this.run === run) {
      this.set({ ...this.state, status: "streaming" });
      link.send("streaming");
    }
  }

  private visibility = () => {
    if (document.hidden && this.context) this.pause("Keep this page open and the screen on.");
  };

  private interrupted = () => {
    this.pause("Audio input changed. Enable the microphone and test it again.");
  };

  async enable(deviceId = this.preferredInput) {
    const link = this.link;
    if (!link || !["paused", "ready"].includes(this.state.status) || document.hidden) return;
    if (this.stream) this.pause();
    const run = ++this.run;
    this.set({ status: "permission" });
    try {
      const context = this.context = new AudioContext();
      const resumed = context.resume().then(() => true, () => false);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true,
          ...(deviceId && { deviceId: { exact: deviceId } }),
        },
        video: false,
      });
      if (this.run !== run) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const track = stream.getAudioTracks()[0];
      track.onended = track.onmute = this.interrupted;
      if (!await resumed || track.readyState !== "live" || track.muted) throw new Error();
      if (this.run !== run) return;
      context.onstatechange = () => {
        if (this.run === run && context.state !== "running") this.interrupted();
      };
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const measure = () => {
        if (this.run !== run) return;
        analyser.getFloatTimeDomainData(samples);
        let energy = 0;
        for (const sample of samples) energy += sample * sample;
        if (this.meter) this.meter.value = Math.min(1, Math.sqrt(energy / samples.length) * 5);
        this.frame = requestAnimationFrame(measure);
      };
      measure();
      const inputs = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      if (this.run !== run) return;
      navigator.mediaDevices.addEventListener("devicechange", this.interrupted);
      this.preferredInput = deviceId;
      this.set({
        status: "ready", inputs: inputs.filter((d) => d.kind === "audioinput"),
        selected: track.getSettings().deviceId ?? deviceId,
      });
      link.send("ready");
      void navigator.wakeLock?.request("screen").then((lock) => {
        if (this.run === run) this.wake = lock;
        else void lock.release();
      }).catch(() => {});
    } catch (error) {
      if (this.run !== run) return;
      this.preferredInput = "";
      this.pause(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Allow microphone access in your browser. Then try again."
        : "This microphone is unavailable. Reconnect it or try the default input.");
    }
  }

  private release() {
    this.run++;
    cancelAnimationFrame(this.frame);
    if (this.meter) this.meter.value = 0;
    navigator.mediaDevices?.removeEventListener("devicechange", this.interrupted);
    for (const track of this.stream?.getTracks() ?? []) {
      track.onended = track.onmute = null;
      track.stop();
    }
    this.stream = undefined;
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close().catch(() => {});
      this.context = undefined;
    }
    void this.wake?.release().catch(() => {});
    this.wake = undefined;
  }

  pause(message?: string) {
    const link = this.link;
    if (!link) return;
    this.release();
    this.set({ status: "paused", message });
    void link.transmit(null);
    link.send("paused");
  }

  disconnect(message?: string) {
    this.release();
    document.removeEventListener("visibilitychange", this.visibility);
    this.link?.close();
    this.link = undefined;
    this.preferredInput = "";
    this.set({ status: "idle", message });
  }
}
