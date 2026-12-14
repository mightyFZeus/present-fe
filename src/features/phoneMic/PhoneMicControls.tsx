"use client";

import { Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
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
      <p>{path ? "Scan the QR code or open " : "Open "}<strong>{url}</strong> on your phone.</p>
      <p>Enter this code and tap Connect phone.</p>
      <span className="pair-number">{phone.code}</span>
      <span>Expires in {seconds}s</span>
      <p>Keep the code private. Pair before you share your screen.</p>
    </div>
  </div>;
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
  return <div className="mic-source paired">
    <div role="status">
      {status === "pairing" && "Getting a pairing code…"}
      {status === "waiting" && <PairCode phone={phone} />}
      {status === "confirm" && <>
        <p>Approve only if the phone shows this number.</p>
        <span className="pair-number">{phone.code}</span>
        <button className="button primary" onClick={() => phone.approve()}>Approve phone</button>
      </>}
      {status === "linking" && "Connecting phone audio…"}
      {status === "paused" && "Phone connected. Tap Enable microphone on your phone."}
      {status === "ready" && "Phone microphone ready. Start Following when you are ready."}
      {status === "starting" && "Waiting for phone audio…"}
      {status === "streaming" && "Phone microphone active"}
      {status === "lost" && <>
        <p>Phone connection ended or code expired. Try again on the same Wi-Fi network.</p>
        <button className="text-button" onClick={() => void phone.pair()}>Get a new code</button>
      </>}
    </div>
    {!active && <button className="button secondary" disabled={disabled} onClick={() => phone.disconnect()}>
      {status === "confirm" ? "Reject phone" : "Use this computer"}
    </button>}
  </div>;
}
