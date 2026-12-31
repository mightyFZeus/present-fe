"use client";

import { Mic, MicOff, Pause, Play, Square } from "lucide-react";
import { MicrophoneNotice } from "@/features/audio/MicrophoneNotice";
import { BrandMark } from "@/components/BrandMark";
import { useEffect, useRef, useState } from "react";
import { canRequest, type FollowAction } from "./following";
import { PhoneInput, type PhoneState } from "./PhoneInput";

export function PhoneFollowingControls({ state, command }: {
  state: PhoneState;
  command: (action: FollowAction) => void;
}) {
  const { following, pending, status } = state;
  if (!following || following === "stopped" || following === "off") return null;
  const held = following === "held" || following === "resumable";
  const busy = following === "starting" || status === "permission" || !!pending;
  const action = following === "live" || following === "reconnecting" ? "hold" : held ? "resume" : "start";
  const label = pending === "stop" ? "Stopping…" : pending === "hold" ? "Holding…" :
    busy ? "Starting…" : action === "hold" ? "Hold" : held ? "Resume" : "Start following";
  const enabled = action === "hold" || (held && status === "paused") ||
    (status === "ready" && canRequest(action, following));
  return <div className="phone-following" role="group" aria-label="Following controls">
    <button type="button" onClick={() => command(action)} disabled={busy || !enabled}>
      {action === "hold" ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
      {label}
    </button>
    {canRequest("stop", following) && <button type="button" className="phone-stop"
      onClick={() => command("stop")} disabled={!!pending} aria-label="Stop following">
      <Square size={16} fill="currentColor" aria-hidden="true" /> Stop
    </button>}
  </div>;
}

export function PhonePage() {
  const meter = useRef<HTMLMeterElement>(null);
  const code = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<PhoneState>({ status: "idle" });
  const [input] = useState(() => new PhoneInput(setState));
  useEffect(() => {
    const fragment = location.hash.slice(1);
    if (fragment) history.replaceState(history.state, "", location.pathname);
    if (code.current && /^\d{6}$/.test(fragment)) code.current.value = fragment;
    return () => input.disconnect();
  }, [input]);
  const active = state.status === "ready" || state.status === "streaming";
  useEffect(() => {
    input.attachMeter(meter.current);
    return () => input.attachMeter(null);
  }, [input, active]);
  const live = state.status === "streaming";
  const held = state.following === "held" || state.following === "resumable";
  const starting = state.following === "starting";
  return <main className="phone-page">
    <div className="phone-card">
      <div className="phone-brand"><BrandMark /> Klydie</div>
      <h1>Phone microphone</h1>
      {state.status === "idle" ? <form onSubmit={(event) => {
        event.preventDefault();
        input.pair(code.current?.value ?? "");
      }}>
        <label htmlFor="pair-code">Six-digit code from your presentation screen</label>
        <input id="pair-code" type="text" inputMode="numeric" autoComplete="off" placeholder="000000"
          pattern="[0-9]{6}" required ref={code} maxLength={6}
          onInput={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, ""); }} />
        <button type="submit">Connect phone</button>
      </form> : <>
        <div role="status" className="phone-state">
          {state.status === "pairing" && "Waiting for the presentation device…"}
          {state.status === "confirm" && <>
            <span>Approve on the presentation device only if both numbers match.</span>
            <strong className="phone-code">{state.challenge}</strong>
          </>}
          {state.status === "linking" && "Connecting audio…"}
          {state.status === "permission" && "Waiting for microphone access…"}
          {state.relay && <span>Direct audio is unavailable. Klydie will relay your audio to the presentation device during Following.</span>}
          {state.status === "paused" && (held
            ? "Following is on hold. Resume turns your microphone back on."
            : "Connected. Your microphone is off.")}
          {starting && (live ? "Your microphone is live. Connecting to the presentation…" : "Starting Following…")}
          {!starting && state.status === "ready" && (state.following
            ? held ? "Your mic is ready. Resume here or on the presentation screen."
              : "Speak to test your mic. Only this phone hears you until Following starts."
            : "Speak to test the level. Start Following on the presentation device when you’re ready.")}
          {live && !starting && (state.following === "reconnecting"
            ? "Reconnecting… The presentation device is discarding microphone audio."
            : state.following === "live"
            ? "Following your voice. Your microphone is live."
            : "Your microphone is live. Audio goes to the presentation device for Following.")}
        </div>
        {active && <>
          <meter ref={meter} aria-label="Microphone level" min={0} max={1} />
          {!live && !starting && !state.pending && !!state.inputs?.length && <label>Microphone
            <select value={state.selected} onChange={(e) => void input.enable(e.target.value)}>
              <option value="">Phone default</option>
              {state.inputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || "Input " + (i + 1)}</option>)}
            </select>
          </label>}
        </>}
        <PhoneFollowingControls state={state} command={(action) => input.command(action)} />
        {state.status === "paused" && <button className={held ? "phone-leave" : undefined}
          disabled={!!state.pending} onClick={() => void input.enable()}>
          <Mic size={18} aria-hidden="true" /> {held ? "Test microphone" : "Enable microphone"}
        </button>}
        {active && <button className={state.following && state.following !== "off" ? "phone-leave" : live ? "phone-live" : ""} onClick={() => input.pause()}><MicOff size={18} /> Mute microphone</button>}
        <button className="phone-leave" onClick={() => input.disconnect()}>Disconnect</button>
      </>}
      {state.message && <p role="alert">{state.message}</p>}
      <p className="phone-tip">
        {live
          ? "Your mic stays live in the background if your browser allows it. Some phones silence it when the screen locks."
          : state.status === "paused" || active || state.status === "permission"
          ? "Keep this page visible until Following starts. Your mic can then stay live in other apps or with the screen locked."
          : "Keep your phone nearby, or use a headset with a microphone."}
      </p>
    </div>
    {state.issue && <MicrophoneNotice issue={state.issue}
      dismiss={() => input.dismissNotice()}
      retry={() => void input.enable()}
    />}
  </main>;
}
