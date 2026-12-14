"use client";

import { Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import type { PhoneMicHost } from "./PhoneMicHost";
import { pairingQR } from "./qr";

function PairCode({ phone }: { phone: PhoneMicHost }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((phone.expiresAt - now) / 1000));
  const url = window.location.origin + "/mic";
  const path = pairingQR(url + "#" + phone.code);
  return <div className="pair-details">
    {path && <svg role="img" aria-label="Scan to pair your phone" viewBox="0 0 37 37"
      width="148" height="148" shapeRendering="crispEdges">
      <rect width="37" height="37" fill="white" /><path d={path} fill="black" />
    </svg>}
    <div>
      <p>{path ? "Scan with your phone or open " : "On your phone, open "}<strong>{url}</strong></p>
      <span className="pair-number">{phone.code}</span>
      <p>Tap Connect phone. Enter the code if needed.</p>
      <p className="pair-time">Expires in {seconds}s</p>
    </div>
  </div>;
}

function PairDialog({ phone, confirm }: { phone: PhoneMicHost; confirm: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="pair-dialog" aria-labelledby="pair-title"
    onCancel={(e) => { e.preventDefault(); phone.disconnect(); }}>
    <header>
      <h2 id="pair-title">{confirm ? "Confirm your phone" : "Connect your phone"}</h2>
      <button className="icon-button" aria-label="Cancel pairing" onClick={() => phone.disconnect()}><X size={18} /></button>
    </header>
    {confirm ? <div className="pair-confirm" aria-live="polite">
      <p>Approve only if the phone shows this number.</p>
      <span className="pair-number">{phone.code}</span>
      <div>
        <button className="button secondary" onClick={() => phone.disconnect()}>Reject phone</button>
        <button className="button primary" onClick={() => phone.approve()}>Approve phone</button>
      </div>
    </div> : <PairCode phone={phone} />}
    <p className="pair-privacy">Pair before you share your screen. Keep this code private.</p>
  </dialog>;
}

export function PhoneMicControls({ phone, disabled }: { phone: PhoneMicHost; disabled: boolean }) {
  const status = useAppSelector((state) => state.workspace.phone);
  if (status === "computer") return <div className="mic-source">
    <span>This computer</span>
    <button className="text-button" disabled={disabled} onClick={() => void phone.pair()}>
      <Smartphone size={16} aria-hidden="true" /> Use phone as microphone
    </button>
  </div>;
  const active = status === "streaming" || status === "starting";
  const pairing = status === "waiting" || status === "confirm";
  return <div className="mic-source paired">
    {pairing && <PairDialog phone={phone} confirm={status === "confirm"} />}
    <div role="status">
      {status === "pairing" && "Getting a pairing code…"}
      {(status === "waiting" || status === "confirm") && "Pairing your phone…"}
      {status === "linking" && "Connecting phone audio…"}
      {phone.relay && <span className="pair-route">Via Prezntly</span>}
      {status === "paused" && "Phone connected. Tap Enable microphone on your phone."}
      {status === "ready" && "Phone microphone ready. Start Following when you are ready."}
      {status === "starting" && "Waiting for phone audio…"}
      {status === "streaming" && "Phone microphone active"}
      {status === "lost" && <>
        <p>{phone.problem || "The phone disconnected. Pair again to reconnect."}</p>
        <button className="text-button" onClick={() => void phone.pair()}>Get a new code</button>
      </>}
    </div>
    {!active && <button className="button secondary" disabled={disabled} onClick={() => phone.disconnect()}>
      Use this computer
    </button>}
  </div>;
}
