import { getApiOrigin } from "@/lib/api/axiosClient";
import { accessIssue, microphoneIssues, type MicrophoneIssue } from "@/features/audio/microphoneIssues";
import { canRequest, type FollowAction, type FollowState } from "./following";
import { MicLink } from "./MicLink";

export interface PhoneState {
  status: "idle" | "pairing" | "confirm" | "linking" | "paused" | "permission" | "ready" | "streaming";
  relay?: boolean;
  following?: FollowState;
  pending?: FollowAction | "enabling";
  challenge?: string;
  message?: string;
  issue?: MicrophoneIssue;
  inputs?: MediaDeviceInfo[];
  selected?: string;
}

export class PhoneInput {
  private state: PhoneState = { status: "idle" };
  private following?: FollowState;
  private pending?: FollowAction | "enabling";
  private controlTimeout?: ReturnType<typeof setTimeout>;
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
    this.state = { ...state, relay: this.link?.relay, following: this.following, pending: this.pending };
    this.render(this.state);
  }

  pair(code: string) {
    const origin = getApiOrigin();
    if (!origin || !/^\d{6}$/.test(code)) return this.disconnect("Enter a valid six-digit code.");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      return this.disconnect(microphoneIssues.unsupported.message, "unsupported");
    }
    this.disconnect();
    this.set({ status: "pairing" });
    try {
      this.link = new MicLink("phone", code, origin, (url) => new WebSocket(url), {
        event: (type, value) => this.event(type, value),
        following: (state) => this.updateFollowing(state),
        lost: () => this.disconnect(this.pending === "stop" ? "Phone disconnected. Check the presentation screen to confirm Stop."
          : this.state.status === "pairing"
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

  private clearPending() {
    clearTimeout(this.controlTimeout);
    this.pending = undefined;
  }

  private updateFollowing(state?: FollowState): void {
    if (state === "stopped") return this.disconnect();
    this.following = state;
    const action = this.pending;
    if (action === "stop" || action === "hold") {
      if (state === undefined) return this.pause("Check Following on the presentation screen.");
      // The live acknowledgment may cross a Stop sent during startup. Keep
      // the mic silent and the watchdog active until the host answers.
      return this.set(this.state);
    }
    if (state === undefined && action) return this.pause("Use the controls on the presentation screen.");
    this.clearPending();
    // The device reports readiness over the audio socket. Wait for the host
    // to receive it before requesting Resume over the separate control path.
    if (action === "enabling" && state === "resumable" && this.state.status === "ready") {
      return this.sendCommand("resume");
    }
    const rejected = (action === "start" && state === "ready") ||
      (action === "resume" && state === "resumable");
    this.set(rejected ? { ...this.state, message: "Use the controls on the presentation screen." } : this.state);
  }

  command(action: FollowAction) {
    if (!this.link || !this.following || this.pending || document.hidden) return;
    if (action === "resume" && this.following === "held" && this.state.status === "paused") {
      this.pending = "enabling";
      void this.enable();
      return;
    }
    if (canRequest(action, this.following)) this.sendCommand(action);
  }

  private sendCommand(action: FollowAction): void {
    const link = this.link;
    if (!link || document.hidden || ((action === "start" || action === "resume") &&
        this.state.status !== "ready")) return;
    if (!link.sendControl(action)) {
      this.updateFollowing();
      if (action === "hold" || action === "stop") this.pause("Check Following on the presentation screen.");
      return;
    }
    if (action === "hold" || action === "stop") {
      // Stop sending speech immediately, even if the host is slow to reply.
      for (const track of this.stream?.getAudioTracks() ?? []) track.enabled = false;
    }
    this.pending = action;
    this.waitForReply();
    this.set({ ...this.state, message: undefined });
  }

  private waitForReply() {
    this.controlTimeout = setTimeout(() => {
      this.pause("Check Following on the presentation screen.");
    }, 5000);
  }

  private event(type: string, value: string) {
    switch (type) {
      case "confirm": this.set({ status: "confirm", challenge: value }); break;
      case "approved": this.set({ status: "linking" }); break;
      case "switching":
        this.following = undefined;
        this.release();
        this.set({ status: "linking" });
        break;
      case "relay":
        // Renew consent if the path changes while the microphone is active.
        this.following = undefined;
        this.release();
        this.set({ status: "paused" });
        break;
      case "connected": this.set({ status: "paused" }); break;
      case "start": void this.transmit(); break;
      case "hold": this.pause(this.following ? undefined : "Following is on hold. Enable the microphone to resume."); break;
    }
  }

  private async transmit() {
    const track = this.stream?.getAudioTracks()[0];
    const link = this.link;
    if (!link) return;
    if (track?.muted) return this.interrupted("muted");
    if (document.hidden || !track || this.state.status !== "ready" || track.readyState !== "live") {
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
    this.pause("No audio reached Klydie in the background. Keep this page visible on this phone. Enable the microphone and resume Following.");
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

  dismissNotice() {
    this.set({ ...this.state, issue: undefined });
  }

  private deviceChanged = () => this.interrupted();

  private interrupted = (issue?: MicrophoneIssue) => {
    if (document.hidden && this.state.status === "streaming") this.backgroundBlocked = true;
    this.pause(issue ? microphoneIssues[issue].message :
      "Your phone interrupted the microphone. Enable it again, then resume Following on the presentation device.", issue);
  };

  async enable(deviceId = this.preferredInput) {
    const link = this.link;
    if (!link || !["paused", "ready"].includes(this.state.status) || document.hidden) return;
    if (this.stream) this.pause();
    const run = ++this.run;
    this.set({ status: "permission" });
    let requestingMicrophone = false;
    try {
      const context = this.context = new AudioContext();
      const resumed = context.resume().then(() => true, () => false);
      requestingMicrophone = true;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true,
          ...(deviceId && { deviceId: { exact: deviceId } }),
        },
        video: false,
      });
      requestingMicrophone = false;
      if (this.run !== run) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const track = stream.getAudioTracks()[0];
      if (!track) return this.interrupted("unavailable");
      track.onmute = () => { if (this.run === run) this.interrupted("muted"); };
      track.onended = () => { if (this.run === run) this.interrupted("unavailable"); };
      const running = await resumed;
      if (this.run !== run) return;
      if (track.readyState !== "live") return this.interrupted("unavailable");
      if (track.muted || track.enabled === false) return this.interrupted("muted");
      if (!running) return this.interrupted();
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
      navigator.mediaDevices.addEventListener("devicechange", this.deviceChanged);
      this.preferredInput = deviceId;
      this.set({
        status: "ready", inputs: inputs.filter((d) => d.kind === "audioinput"),
        selected: track.getSettings().deviceId ?? deviceId,
      });
      link.send("ready");
      if (this.pending === "enabling") this.waitForReply();
      void navigator.wakeLock?.request("screen").then((lock) => {
        if (this.run === run && (this.state.status === "ready" || this.backgroundBlocked)) this.wake = lock;
        else void lock.release();
      }).catch(() => {});
    } catch (error) {
      if (this.run !== run) return;
      this.preferredInput = "";
      if (requestingMicrophone) this.interrupted(accessIssue(error));
      else this.interrupted();
    }
  }

  private release() {
    this.clearPending();
    this.run++;
    this.clearSilenceWatch();
    cancelAnimationFrame(this.frame);
    if (this.meter) this.meter.value = 0;
    navigator.mediaDevices?.removeEventListener("devicechange", this.deviceChanged);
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

  pause(message?: string, issue?: MicrophoneIssue) {
    const link = this.link;
    if (!link) return;
    this.release();
    this.set({ status: "paused", message, issue });
    void link.transmit(null);
    link.send("paused");
  }

  disconnect(message?: string, issue?: MicrophoneIssue) {
    this.release();
    document.removeEventListener("visibilitychange", this.visibility);
    this.link?.close();
    this.link = undefined;
    this.preferredInput = "";
    this.following = undefined;
    this.set({ status: "idle", message, issue });
  }
}
