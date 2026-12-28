"use client";

import { Mic, Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAppSelector, useAppStore } from "@/store/hooks";
import type { RootState } from "@/store/store";
import type { CaptureController } from "@/features/audio/CaptureController";
import { presentationPhoneOptionsChanged, selectPresentation } from "@/features/workspace/presentationSlice";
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
      <p>Enter the code if needed, then tap Connect phone.</p>
      <p className="pair-time">Expires in {seconds}s</p>
    </div>
  </div>;
}

function PhoneDialog({ title, closeLabel, close, children }: {
  title: string;
  closeLabel: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="pair-dialog" aria-labelledby="pair-title"
    onCancel={(e) => { e.preventDefault(); close(); }}>
    <header>
      <h2 id="pair-title">{title}</h2>
      <button className="icon-button" aria-label={closeLabel} onClick={close}><X size={18} /></button>
    </header>
    {children}
  </dialog>;
}

function canRecover({ auth, workspace, live }: RootState) {
  return Boolean(auth.accessToken && workspace.snapshot && workspace.deck && live.status !== "stopping" &&
    ["off", "held", "error"].includes(workspace.mic.status));
}

// Keep the one pairing dialog inside the fullscreen stage, outside both hidden control panels.
export function PhoneMicDialogs({ capture, ready }: { capture: CaptureController; ready: boolean }) {
  const store = useAppStore();
  const view = useAppSelector(selectPresentation);
  const status = useAppSelector((state) => state.workspace.phone);
  const deck = useAppSelector((state) => state.workspace.deckIntent);
  const generation = useAppSelector((state) => state.auth.generation);
  const enabled = useAppSelector(canRecover);
  const phone = capture.phone;
  if (view.phoneOptionsOpen && (status === "lost" || status === "paused")) {
    const choose = (source: "phone" | "computer") => {
      const state = store.getState();
      if (!ready || !canRecover(state) || !selectPresentation(state).phoneOptionsOpen ||
          state.auth.generation !== generation || state.workspace.deckIntent !== deck ||
          state.workspace.phone !== status) return;
      if (source === "phone") return void phone.pair();
      // Start in the click so the browser can request permission. Keep the held transcript.
      phone.disconnect();
      void capture.start();
    };
    const lost = status === "lost";
    return <PhoneDialog title={lost ? "Phone connection ended" : "Phone microphone paused"}
      closeLabel="Keep presenting without audio" close={() => store.dispatch(presentationPhoneOptionsChanged(false))}>
      <div className="phone-recovery">
        <p>{lost ? phone.problem || "Choose a microphone to continue following your voice."
          : "Select Resume on the phone if available, or enable its microphone and resume here. You can also choose another microphone."}</p>
        <button className="button primary" disabled={!ready || !enabled} onClick={() => choose("phone")}>
          <Smartphone size={17} aria-hidden="true" /> Reconnect phone
        </button>
        <button className="button secondary" disabled={!ready || !enabled} onClick={() => choose("computer")}>
          <Mic size={17} aria-hidden="true" /> Use laptop microphone
        </button>
        <p className="pair-privacy">Pause screen sharing before you reconnect. Your pairing code will appear here.</p>
      </div>
    </PhoneDialog>;
  }
  if (!ready || (status !== "waiting" && status !== "confirm")) return null;
  const confirm = status === "confirm";
  const cancel = () => phone.disconnect(view.active);
  return <PhoneDialog title={confirm ? "Confirm your phone" : "Connect your phone"}
    closeLabel="Cancel pairing" close={cancel}>
    {confirm ? <div className="pair-confirm" aria-live="polite">
      <p>Approve only if the phone shows this number.</p>
      <span className="pair-number">{phone.code}</span>
      <p>On a direct connection, this phone can start, hold, resume and stop Following for this deck. Live audio uses workspace credits.</p>
      <div>
        <button className="button secondary" onClick={cancel}>Reject phone</button>
        <button className="button primary" onClick={() => phone.approve()}>Approve phone</button>
      </div>
    </div> : <PairCode phone={phone} />}
    <p className="pair-privacy">Pair before you share your screen. Keep this code private.</p>
  </PhoneDialog>;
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
      {(status === "waiting" || status === "confirm") && "Pairing your phone…"}
      {status === "linking" && "Connecting phone audio…"}
      {phone.relay && <span className="pair-route">Via Klydie</span>}
      {status === "paused" && "Phone connected. Turn on the mic or resume on your phone."}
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
