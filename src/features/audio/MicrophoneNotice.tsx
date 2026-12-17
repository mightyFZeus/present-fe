"use client";

import { MicOff, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { microphoneIssues, type MicrophoneIssue } from "./microphoneIssues";
import "./microphoneNotice.css";

export function MicrophoneNotice({ issue, dismiss, retry, busy = false }: {
  issue: MicrophoneIssue;
  dismiss: () => void;
  retry: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  const copy = microphoneIssues[issue];

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} className="mic-notice" role="alertdialog"
    aria-labelledby={title} aria-describedby={description}
    onCancel={(event) => { event.preventDefault(); dismiss(); }}>
    <div className="mic-notice-head">
      <span><MicOff size={23} aria-hidden="true" /></span>
      <button type="button" aria-label="Close microphone notice" onClick={dismiss}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
    <h2 id={title}>{copy.title}</h2>
    <p id={description}>{copy.message}</p>
    <div className="mic-notice-actions">
      {issue !== "unsupported" && <button type="button" disabled={busy} onClick={retry}>
        Try microphone again
      </button>}
      <button type="button" onClick={dismiss}>Dismiss</button>
    </div>
  </dialog>;
}
