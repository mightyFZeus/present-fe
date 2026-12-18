"use client";

import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { listenToDemo, type DemoScene, type DemoTarget, type MicState } from "./demoSpeech";

const idle: MicState = { status: "off", message: "" };

export function useDemoMicrophone(
  scene: DemoScene,
  onBegin: (button: HTMLButtonElement) => void,
  move: (target: DemoTarget) => void,
) {
  const [state, setState] = useState(idle);
  const cancel = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => cancel.current?.(), []);

  function stop() {
    cancel.current?.();
    setState(idle);
  }

  function toggle(button: HTMLButtonElement) {
    if (state.status !== "off") return stop();
    onBegin(button);
    cancel.current = listenToDemo(scene, button, (next) => {
      if (next.status === "off") cancel.current = undefined;
      setState(next);
    }, move);
  }

  return { ...state, active: state.status !== "off", stop, toggle };
}

export type DemoMic = ReturnType<typeof useDemoMicrophone>;
type Props = { mic: DemoMic; noticeId: string };

export function DemoMicButton({ mic, noticeId }: Props) {
  const Icon = mic.active ? MicOff : Mic;
  return <button type="button" className="demo-mic" aria-describedby={noticeId}
    data-active={mic.active} onClick={(event) => mic.toggle(event.currentTarget)}>
    <Icon size={17} aria-hidden="true" />
    {mic.status === "starting" ? "Cancel" : mic.active ? "Stop mic" : "Try with mic"}
  </button>;
}

export function DemoMicNotice({ mic, noticeId }: Props) {
  return <div id={noticeId} role="status" aria-atomic="true" className="demo-mic-notice">
    {mic.status === "listening" && <strong>Listening</strong>}
    <span>
      {mic.message}
      {!mic.active && <span className="demo-privacy">Prezntly sends audio to ElevenLabs for up to 5 minutes.</span>}
    </span>
  </div>;
}
