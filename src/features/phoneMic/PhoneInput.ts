import { getApiOrigin } from "@/lib/api/axiosClient";
import { MicLink } from "./MicLink";

export interface PhoneState {
  status: "idle" | "pairing" | "confirm" | "linking" | "paused" | "permission" | "ready" | "streaming";
  relay?: boolean;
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
  private source?: MediaStreamAudioSourceNode;
  private relayNode?: AudioWorkletNode;
  private relayGain?: GainNode;
  private wake?: WakeLockSentinel;
  private silenceWatch?: ReturnType<typeof setInterval>;
  private zeroFrames = 0;
  private backgroundBlocked = false;
  private run = 0;
  private frame = 0;
  private preferredInput = "";

  private meter: HTMLMeterElement | null = null;
  attachMeter = (element: HTMLMeterElement | null) => { this.meter = element; };

  constructor(private render: (state: PhoneState) => void) {}

  private set(state: PhoneState) {
    this.state = { ...state, relay: this.link?.relay };
    this.render(this.state);
  }

  pair(code: string) {
    const origin = getApiOrigin();
    if (!origin || !/^\d{6}$/.test(code)) return this.disconnect("Enter a valid six-digit code.");
    if (!window.isSecureContext || !navigator.mediaDevices) {
      return this.disconnect("Open the secure Prezntly link in a browser that supports microphone access.");
    }
    this.disconnect();
    this.set({ status: "pairing" });
    try {
      this.link = new MicLink("phone", code, origin, (url) => new WebSocket(url), {
        event: (type, value) => this.event(type, value),
        lost: () => this.disconnect(this.state.status === "pairing"
          ? "Could not join the presentation. Check the connection and use the code currently shown."
          : this.state.status === "confirm"
            ? "The presentation device did not approve this request. Pair again."
            : "The phone lost its connection. Check your internet connection and pair again."),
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
      case "switching":
        this.release();
        this.set({ status: "linking" });
        break;
      case "relay":
        // Renew consent if the path changes while the microphone is active.
        this.release();
        this.set({ status: "paused" });
        break;
      case "connected": this.set({ status: "paused" }); break;
      case "start": void this.transmit(); break;
      case "hold": this.pause("Following is on hold. Enable the microphone to resume."); break;
    }
  }

  private async transmit() {
    const track = this.stream?.getAudioTracks()[0];
    const link = this.link;
    if (!link) return;
    if (document.hidden || !track || this.state.status !== "ready" || track.readyState !== "live" || track.muted) {
      this.pause("Enable your microphone before you start Following.");
      return;
    }
    const run = this.run;
    if (link.relay) {
      if (!this.relayNode) return this.pause("Enable the microphone again.");
    } else if (!await link.transmit(track) || this.run !== run) return;
    if (document.hidden) return this.pause("Return to the microphone page before starting Following.");

    this.set({ ...this.state, status: "streaming" });
    link.send("streaming");
    if (this.run !== run) return;
    this.relayNode?.port.postMessage({ type: "revision", revision: String(run), enabled: true });
    // After a silent background session, protect the retry from automatic sleep.
    if (!this.backgroundBlocked) this.releaseWakeLock();
    this.mediaControls(true);
  }

  private visibility = () => {
    this.clearSilenceWatch();
    if (!this.context) return;
    if (this.state.status !== "streaming") {
      if (document.hidden) this.pause("Keep this page visible until Following starts.");
      return;
    }
    if (document.hidden && !this.link?.relay) this.watchDirectInput();
    // WebRTC sends the microphone track directly. Only its meter needs Web Audio.
    if (!document.hidden && !this.link?.relay && this.context.state === "suspended") {
      void this.context.resume().catch(() => {});
    }
  };

  // Android can substitute all-zero samples while packets keep arriving.
  // Never use a volume threshold. Quiet speech must keep Following active.
  private watchDirectInput() {
    const link = this.link;
    if (!link) return;
    let baseline: { energy: number; duration: number } | undefined;
    const sample = async () => {
      const next = await link.inputEnergy().catch(() => undefined);
      if (!next || this.silenceWatch !== watch || !document.hidden) return;
      if (!baseline || next.energy !== baseline.energy || next.duration < baseline.duration) {
        baseline = next;
      } else if (next.duration - baseline.duration >= 8) {
        this.silentInBackground();
      }
    };
    const watch = this.silenceWatch = setInterval(sample, 2000);
    void sample();
  }

  private clearSilenceWatch() {
    clearInterval(this.silenceWatch);
    this.silenceWatch = undefined;
    this.zeroFrames = 0;
  }

  private silentInBackground() {
    this.backgroundBlocked = true;
    this.pause("No audio reached Prezntly in the background. Keep this page visible on this phone. Enable the microphone and resume Following.");
  }

  // Where available, expose a way to stop the mic without reopening the tab.
  // Starting capture always requires a visible page and a user action.
  private mediaControls(active: boolean) {
    const session = navigator.mediaSession;
    if (!session) return;
    const run = this.run;
    const mute = () => { if (this.run === run) this.pause(); };
    const end = () => { if (this.run === run) this.disconnect(); };
    for (const action of ["togglemicrophone", "hangup"]) {
      try {
        const handler = action === "hangup" ? end : mute;
        session.setActionHandler(action as MediaSessionAction, active ? handler : null);
      } catch { /* Some browsers only support playback controls. */ }
    }
    try {
      void session.setMicrophoneActive?.(active)?.catch(() => {});
    } catch { /* Microphone status is optional. */ }
  }

  private releaseWakeLock() {
    void this.wake?.release().catch(() => {});
    this.wake = undefined;
  }

  private interrupted = () => {
    if (document.hidden && this.state.status === "streaming") this.backgroundBlocked = true;
    this.pause("Your phone interrupted the microphone. Enable it again, then resume Following on the presentation device.");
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
        if (this.run !== run || context.state === "running") return;
        if (link.relay || this.state.status !== "streaming") this.interrupted();
      };
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      const source = this.source = context.createMediaStreamSource(stream);
      source.connect(analyser);
      if (link.relay) {
        await context.audioWorklet.addModule("/audio/present-capture-worklet.mjs");
        if (this.run !== run) return;
        const node = this.relayNode = new AudioWorkletNode(context, "present-capture", {
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
        });
        const gain = this.relayGain = context.createGain();
        gain.gain.value = 0;
        node.port.onmessage = ({ data }) => {
          if (this.run !== run || this.state.status !== "streaming" ||
              data.type !== "pcm" || data.revision !== String(run)) return;
          if (!Number.isFinite(data.time) || context.currentTime - data.time >= 0.2) {
            this.zeroFrames = 0;
            return;
          }
          const silent = document.hidden && new Int16Array(data.buffer).every((value) => value === 0);
          this.zeroFrames = silent ? this.zeroFrames + 1 : 0;
          if (this.zeroFrames >= 160) return this.silentInBackground(); // 8 s at 50 ms per frame
          link.sendAudio(data.buffer);
        };
        node.onprocessorerror = () => { if (this.run === run) this.interrupted(); };
        source.connect(node);
        node.connect(gain);
        gain.connect(context.destination);
      }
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
        if (this.run === run && (this.state.status === "ready" || this.backgroundBlocked)) this.wake = lock;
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
    this.clearSilenceWatch();
    cancelAnimationFrame(this.frame);
    if (this.meter) this.meter.value = 0;
    navigator.mediaDevices?.removeEventListener("devicechange", this.interrupted);
    for (const track of this.stream?.getTracks() ?? []) {
      track.onended = track.onmute = null;
      track.stop();
    }
    this.stream = undefined;
    if (this.relayNode) {
      this.relayNode.port.onmessage = null;
      this.relayNode.onprocessorerror = null;
      this.relayNode.disconnect();
      this.relayNode = undefined;
    }
    this.relayGain?.disconnect();
    this.relayGain = undefined;
    this.source?.disconnect();
    this.source = undefined;
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close().catch(() => {});
      this.context = undefined;
    }
    this.releaseWakeLock();
    if (this.state.status === "streaming") this.mediaControls(false);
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
