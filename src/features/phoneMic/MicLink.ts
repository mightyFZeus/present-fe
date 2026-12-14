type Signal = { type: string; value?: string; iceServers?: RTCIceServer[] };
type Role = "host" | "phone";

export interface LinkEvents {
  event(type: string, value: string): void;
  audio?(frame: ArrayBuffer): void;
  lost(): void;
}

// Only v2 peers can opt into a bounded PCM relay if direct audio fails.
// The phone sends one audio track. The presentation device never sends media.
export class MicLink {
  private socket: WebSocket;
  private peer?: RTCPeerConnection;
  private sender?: RTCRtpSender;
  private receiver?: RTCRtpReceiver;
  private playback?: HTMLAudioElement;
  private closed = false;
  private lastPong = Date.now();
  private pulse: ReturnType<typeof setInterval>;
  private timeout?: ReturnType<typeof setTimeout>;
  private connected = false;
  private supportsRelay = false;
  private switching = false;
  private frames = 0;
  relay = false;

  constructor(
    private role: Role, credential: string, origin: string,
    factory: (url: string) => WebSocket, private events: LinkEvents,
  ) {
    const socket = this.socket = factory(origin.replace(/^http/, "ws") + "/v1/phone-mics/connect");
    socket.binaryType = "arraybuffer";
    socket.onopen = () => {
      socket.onopen = null;
      this.send(role + "_v2", credential);
      credential = "";
    };
    socket.onmessage = ({ data }) => {
      if (this.closed) return;
      if (data instanceof ArrayBuffer) {
        if (!this.relay || this.role !== "host" || data.byteLength !== 1600) return this.fail();
        this.frames++;
        this.events.audio?.(data);
        return;
      }
      try { void this.handle(JSON.parse(data)).catch(this.fallback); }
      catch { this.fail(); }
    };
    socket.onclose = socket.onerror = this.fail;
    this.pulse = setInterval(() => {
      if (Date.now() - this.lastPong > 13_000) this.fail();
      else if (socket.readyState === 1) this.send("ping");
    }, 4000);
    window.addEventListener("pagehide", this.fail);
  }

  private fail = () => {
    if (this.closed) return;
    this.close();
    this.events.lost();
  };

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.pulse);
    clearTimeout(this.timeout);
    window.removeEventListener("pagehide", this.fail);
    this.socket.onopen = this.socket.onmessage = this.socket.onerror = this.socket.onclose = null;
    this.socket.close();
    this.releasePeer();
  }

  private releasePeer() {
    clearTimeout(this.timeout);
    const peer = this.peer;
    this.peer = undefined;
    this.sender = undefined;
    if (this.receiver?.track) this.receiver.track.onended = null;
    this.receiver = undefined;
    if (this.playback) {
      this.playback.pause();
      this.playback.srcObject = null;
      this.playback = undefined;
    }
    peer?.close();
  }

  // A failed media path must not invalidate a healthy, approved pairing.
  fallback = () => {
    if (this.closed || this.relay || this.switching) return;
    if (!this.supportsRelay) return this.fail();
    this.switching = true;
    // Stop local capture now, even if the server takes time to confirm the switch.
    if (this.role === "phone" && this.connected) this.events.event("switching", "");
    this.releasePeer();
    this.timeout = setTimeout(this.fail, 8000);
    this.send("relay");
  };

  sendAudio(frame: ArrayBuffer) {
    if (this.closed || !this.relay || this.role !== "phone" || frame.byteLength !== 1600) return;
    if (this.socket.bufferedAmount > 4800) return;
    try { this.socket.send(frame); }
    catch { this.fail(); }
  }

  send(type: string, value?: string) {
    if (this.closed) return;
    // Direct commands can arrive after the other browser requests a switch.
    // Require a fresh ready/start exchange for the new audio path.
    if (this.relay && ["ready", "start", "streaming"].includes(type)) type = "relay_" + type;
    try { this.socket.send(JSON.stringify({ type, value })); }
    catch { this.fail(); }
  }

  private async handle({ type, value = "", iceServers }: Signal) {
    if (type === "pong") { this.lastPong = Date.now(); return; }
    if (type === "relay") {
      if (!this.supportsRelay || this.relay) return;
      this.relay = true;
      this.switching = false;
      this.releasePeer();
      this.events.event("relay", "");
      return;
    }
    if (this.switching || (this.relay && (type === "offer" || type === "answer"))) return;
    if (type === "approved") {
      this.supportsRelay = value === "relay";
      this.events.event("approved", "");
      const pc = this.peer = new RTCPeerConnection({ iceServers });
      this.timeout = setTimeout(this.fallback, this.supportsRelay ? 8500 : 24_000);
      pc.onconnectionstatechange = () => {
        if (this.peer !== pc) return;
        if (["disconnected", "failed", "closed"].includes(pc.connectionState)) this.fallback();
        else if (pc.connectionState === "connected" && !this.connected) {
          this.connected = true;
          clearTimeout(this.timeout);
          this.events.event("connected", "");
        }
      };
      if (this.role === "phone") {
        this.sender = pc.addTransceiver("audio", { direction: "sendonly" }).sender;
        await this.describe(pc, await pc.createOffer());
      } else {
        pc.ontrack = ({ receiver, track }) => {
          if (this.peer !== pc) return;
          if (track.kind !== "audio" || this.receiver) return this.fallback();
          this.receiver = receiver;
          track.onended = this.fallback;
          // Chromium can receive RTP but feed silence to Web Audio until a
          // media element consumes the remote track. Never play it aloud.
          const audio = this.playback = new Audio();
          audio.muted = true;
          audio.srcObject = new MediaStream([track]);
          void audio.play().catch(this.fallback);
        };
      }
      return;
    }
    if (type === "offer" || type === "answer") {
      const pc = this.peer;
      if (!pc || (type === "offer") !== (this.role === "host") ||
          value.match(/^m=/gm)?.length !== 1 || !/^m=audio /m.test(value)) return this.fallback();
      await pc.setRemoteDescription({ type, sdp: value });
      if (type === "offer" && this.peer === pc) await this.describe(pc, await pc.createAnswer());
      return;
    }
    this.events.event(type, value);
  }

  private async describe(pc: RTCPeerConnection, description: RTCSessionDescriptionInit) {
    if (this.peer !== pc) return;
    await pc.setLocalDescription(description);
    // Bundle ICE candidates into one bounded offer or answer.
    if (pc.iceGatheringState !== "complete" && this.peer === pc) {
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          pc.onicegatheringstatechange = null;
          resolve();
        };
        const timer = setTimeout(finish, this.supportsRelay ? 3000 : 5000);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") finish();
        };
      });
    }
    if (this.peer === pc) this.send(description.type, pc.localDescription!.sdp);
  }

  async transmit(track: MediaStreamTrack | null) {
    if (!this.sender || this.closed) return false;
    try {
      await this.sender.replaceTrack(track);
      return !this.closed && !this.switching && !this.relay;
    } catch { this.fallback(); return false; }
  }

  get track() { return this.receiver?.track; }

  // Cumulative input stats distinguish silence from a paused meter or timer.
  async inputEnergy() {
    const stats = await this.sender?.getStats?.();
    let sample: { energy: number; duration: number } | undefined;
    stats?.forEach((entry) => {
      if (entry.type === "media-source" && entry.kind === "audio" &&
          Number.isFinite(entry.totalAudioEnergy) && Number.isFinite(entry.totalSamplesDuration)) {
        sample = { energy: entry.totalAudioEnergy, duration: entry.totalSamplesDuration };
      }
    });
    return sample;
  }

  async packets() {
    if (this.relay) return this.frames;
    const stats = await this.receiver?.getStats();
    let packets = 0;
    stats?.forEach((entry) => {
      if (entry.type === "inbound-rtp") packets += entry.packetsReceived || 0;
    });
    return packets;
  }
}
