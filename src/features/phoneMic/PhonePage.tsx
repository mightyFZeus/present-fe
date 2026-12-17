"use client";

import { Mic, MicOff } from "lucide-react";
import { MicrophoneNotice } from "@/features/audio/MicrophoneNotice";
import { BrandMark } from "@/components/BrandMark";
import { useEffect, useRef, useState } from "react";
import { PhoneInput, type PhoneState } from "./PhoneInput";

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
  return <main className="phone-page">
    <div className="phone-card">
      <div className="phone-brand"><BrandMark /> Prezntly</div>
      <h1>Phone microphone</h1>
      {state.status === "idle" ? <form onSubmit={(event) => {
        event.preventDefault();
        input.pair(code.current?.value ?? "");
      }}>
        <label htmlFor="pair-code">Enter the six-digit code from the presentation device.</label>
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
          {state.relay && <span>Direct audio is unavailable. Prezntly will relay your audio to the presentation device during Following.</span>}
          {state.status === "paused" && "Connected. Your microphone is off."}
          {state.status === "ready" && "Speak to test the level. Only this phone hears you until you start Following on the presentation device."}
          {live && "Your microphone is live. Audio goes to the presentation device for Following."}
        </div>
        {active && <>
          <meter ref={meter} aria-label="Microphone level" min={0} max={1} />
          {!live && !!state.inputs?.length && <label>Microphone
            <select value={state.selected} onChange={(e) => void input.enable(e.target.value)}>
              <option value="">Phone default</option>
              {state.inputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || "Input " + (i + 1)}</option>)}
            </select>
          </label>}
        </>}
        {state.status === "paused" && <button onClick={() => void input.enable()}><Mic size={18} /> Enable microphone</button>}
        {active && <button className={live ? "phone-live" : ""} onClick={() => input.pause()}><MicOff size={18} /> Mute microphone</button>}
        <button className="phone-leave" onClick={() => input.disconnect()}>Disconnect</button>
      </>}
      {state.message && <p role="alert">{state.message}</p>}
      <p className="phone-tip">
        {live
          ? "Your mic stays live in the background if your browser allows it. Some phones silence it when the screen locks."
          : state.status === "paused" || active || state.status === "permission"
          ? "Keep this page visible until Following starts. Your mic can then stay live in other apps or with the screen locked."
          : "Place the phone near you or connect a headset with a microphone."}
      </p>
    </div>
    {state.issue && <MicrophoneNotice issue={state.issue}
      dismiss={() => input.dismissNotice()}
      retry={() => void input.enable()}
    />}
  </main>;
}
