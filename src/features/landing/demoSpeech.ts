import { getApiOrigin } from "@/lib/api/axiosClient";
import { accessIssue, microphoneIssues } from "@/features/audio/microphoneIssues";
import { landingViewport } from "./landingViewport";

export type MicState = {
  status: "off" | "starting" | "listening";
  message: string;
};
export type DemoScene = "hero" | "replies";
export type DemoTarget = number | "next" | "hold";

const unavailable = "Voice demo unavailable. Try again or use the buttons.";
const expired = "The voice demo has ended. You can still use the slide buttons.";
const idle = "Mic off after 30 seconds without speech.";
let endActiveDemo: (() => void) | undefined;
// Only this tab shares a short-lived resume token between the two examples.
let guest: { token: string; expires: number } | undefined;

function targetFor(scene: DemoScene, event: { type: string; slide?: number }): DemoTarget | undefined {
  if (event.type === "next" && scene === "hero") return "next";
  if (event.type === "hold" && scene === "replies") return "hold";
  const slide = event.slide;
  if (event.type !== "slide" || typeof slide !== "number" || !Number.isInteger(slide)) return;
  if (scene === "hero" ? slide >= 1 && slide <= 5 : slide === 2 || slide === 3) return slide;
}

export function listenToDemo(
  scene: DemoScene,
  button: HTMLElement,
  update: (state: MicState) => void,
  move: (target: DemoTarget) => void,
) {
  endActiveDemo?.();
  const origin = getApiOrigin();
  if (!origin || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia ||
      !window.AudioContext || !window.AudioWorkletNode) {
    update({ status: "off", message: unavailable });
    return;
  }

  let context: AudioContext | undefined;
  let stream: MediaStream | undefined;
  let node: AudioWorkletNode | undefined;
  let socket: WebSocket | undefined;
  let observer: IntersectionObserver | undefined;
  let timer: number;
  let cutoff: number;
  let retry: number;
  let finished = false;
  let ready = false;

  function finish(message = "") {
    if (finished) return;
    finished = true;
    endActiveDemo = undefined;
    window.clearTimeout(timer);
    window.clearTimeout(cutoff);
    window.clearTimeout(retry);
    observer?.disconnect();
    window.removeEventListener("pagehide", stop);
    document.removeEventListener("visibilitychange", visibility);
    stream?.getTracks().forEach((track) => track.stop());
    if (node) {
      node.port.onmessage = null;
      node.disconnect();
    }
    socket?.close();
    void context?.close().catch(() => {});
    update({ status: "off", message });
  }
  function stop() { finish(); }
  function visibility() { if (document.hidden) stop(); }
  function timeout(message: string, ms: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => finish(message), ms);
  }

  function endGuest() {
    guest = undefined;
    finish(expired);
  }

  function connect(capture: AudioWorkletNode, retryBusy = true) {
    const url = new URL("/v1/demo/" + scene + "/stream", origin);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url.toString());
    socket = ws;
    let started = false;
    if (guest && guest.expires <= Date.now()) guest = undefined;
    const resume = guest?.token;
    ws.onopen = () => {
      if (!finished) ws.send(resume ?? "new");
    };
    ws.onerror = () => finish(unavailable);
    ws.onclose = ({ reason }) => {
      if (finished) return;
      // A quick change of scene may arrive while the first socket is closing.
      if (reason === "demo busy" && !started && resume && retryBusy) {
        retry = window.setTimeout(() => {
          if (finished) return;
          if (!guest || guest.expires <= Date.now()) return endGuest();
          try { connect(capture, false); } catch { finish(unavailable); }
        }, 250);
        return;
      }
      if (reason === "demo expired") endGuest();
      else if (reason === "demo idle") finish(idle);
      else if (reason === "demo busy") finish("Voice demo busy. Try again in a few minutes.");
      else finish(unavailable);
    };
    ws.onmessage = ({ data }) => {
      if (finished) return;
      try {
        const event = JSON.parse(data);
        if (!started) {
          const remaining = event.remainingMs;
          if (event.type !== "session" || typeof event.token !== "string" ||
              !/^[a-f0-9]{64}$/.test(event.token) || !Number.isInteger(remaining) ||
              remaining > 300_000) return finish(unavailable);
          if (remaining <= 0) return endGuest();
          guest = { token: event.token, expires: Date.now() + remaining };
          // Speech can reset the idle timeout, never this independent deadline.
          cutoff = window.setTimeout(endGuest, remaining);
          started = true;
          capture.port.postMessage({ type: "revision", revision: "demo", enabled: true });
          return;
        }
        if (!ready && event.type !== "ready") return finish(unavailable);
        ready = true;
        timeout(idle, 30_000);
        const target = targetFor(scene, event);
        if (target !== undefined) {
          move(target);
          const message = target === "hold" ? "Staying here." : target === "next" ? "Next slide" : "Slide " + target;
          update({ status: "listening", message });
        } else if (event.type === "ready" || event.type === "speech" || event.type === "miss") {
          const message = event.type === "ready" ? "" : event.type === "speech" ? "Hearing you…" : "Try a suggested line.";
          update({ status: "listening", message });
        } else finish(unavailable);
      } catch {
        finish(unavailable);
      }
    };
    let silent = 0;
    let sentFirstFrame = false;
    capture.port.onmessage = ({ data }) => {
      if (finished || !started || ws.readyState !== WebSocket.OPEN) return;
      if (data.type === "level") {
        silent = data.rms === 0 ? silent + 1 : 0;
        if (silent >= 50) finish(microphoneIssues.muted.message);
      } else if (data.type === "pcm" && data.revision === "demo") {
        // The first real frame opens the provider. Do not queue stale audio while it connects.
        if (!ready && sentFirstFrame) return;
        sentFirstFrame = true;
        if (ws.bufferedAmount > 32_000) return finish("Connection too slow. Try again.");
        ws.send(data.buffer);
      }
    };
  }

  async function start() {
    context = new AudioContext();
    const resumed = context.resume().then(() => true, () => false);
    let input: MediaStream;
    try {
      input = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true },
        video: false,
      });
    } catch (error) {
      return finish(microphoneIssues[accessIssue(error)].message);
    }
    if (finished) return input.getTracks().forEach((track) => track.stop());
    stream = input;
    const track = input.getAudioTracks()[0];
    if (!track || track.readyState !== "live") return finish(microphoneIssues.unavailable.message);
    track.onended = () => finish(microphoneIssues.unavailable.message);
    track.onmute = () => finish(microphoneIssues.muted.message);
    if (track.muted) return finish(microphoneIssues.muted.message);
    update({ status: "starting", message: "Connecting to the voice demo…" });
    timeout(unavailable, 15_000);
    if (!await resumed) return finish(unavailable);
    if (finished) return;
    await context.audioWorklet.addModule("/audio/present-capture-worklet.mjs");
    if (finished) return;
    node = new AudioWorkletNode(context, "present-capture", { outputChannelCount: [1] });
    node.onprocessorerror = () => finish(unavailable);
    const silent = context.createGain();
    silent.gain.value = 0;
    context.createMediaStreamSource(stream).connect(node);
    node.connect(silent);
    silent.connect(context.destination);
    connect(node);
  }

  endActiveDemo = stop;
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", visibility);
  if (window.IntersectionObserver) {
    observer = new window.IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }, { rootMargin: `-${landingViewport().top}px 0px 0px` });
    observer.observe(button);
  }
  update({ status: "starting", message: "Waiting for microphone access…" });
  timeout("Mic off. Try again when you’re ready.", 30_000);
  void start().catch(() => finish(unavailable));
  return stop;
}
