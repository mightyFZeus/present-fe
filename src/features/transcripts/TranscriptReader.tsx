"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAppStore } from "@/store/hooks";
import { readTranscript } from "./transcriptDownload";

type ReaderState =
  | { status: "loading" }
  | { status: "ready"; text: string }
  | { status: "error" };

export function TranscriptReader({ id, presentationId, transcriptId, close }: {
  id: string;
  presentationId: string;
  transcriptId: string;
  close: () => void;
}) {
  const store = useAppStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<ReaderState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    heading.current?.focus();
    return () => { modal.close(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const generation = store.getState().auth.generation;
    const current = () => !controller.signal.aborted && store.resources.isCurrent(generation);

    void readTranscript(
      { presentationId, transcriptId },
      { signal: controller.signal, dispatch: store.dispatch, extra: store.resources },
    ).then(
      (text) => { if (current()) setState({ status: "ready", text }); },
      () => { if (current()) setState({ status: "error" }); },
    );

    return () => controller.abort();
  }, [attempt, presentationId, store, transcriptId]);

  function dismiss() {
    dialog.current?.close();
    close();
  }

  function retry() {
    heading.current?.focus();
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  return <dialog
    ref={dialog}
    className="transcript-reader"
    id={id}
    aria-labelledby={`${id}-heading`}
    onCancel={(event) => {
      event.preventDefault();
      dismiss();
    }}
  >
    <header className="transcript-reader-header">
      <h3 id={`${id}-heading`} tabIndex={-1} ref={heading}>Session transcript</h3>
      <button type="button" className="button secondary" onClick={dismiss}>
        Close
      </button>
    </header>
    <div className="transcript-reader-content">
      {state.status === "loading" &&
        <p className="supporting" role="status">Loading transcript…</p>}
      {state.status === "error" && <div className="transcript-reader-error">
        <p className="error-text" role="alert">The transcript could not load.</p>
        <button type="button" className="button secondary" onClick={retry}>Try again</button>
      </div>}
      {state.status === "ready" && <pre
        className="transcript-reader-text"
        tabIndex={0}
        role="region"
        aria-label="Saved transcript text"
      >{state.text.trim() ? state.text : "This session has no saved speech."}</pre>}
    </div>
  </dialog>;
}
