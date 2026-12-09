"use client";

import { useId, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { creditNoticeDismissed } from "./creditNoticeSlice";

export function CreditNoticeDialog() {
  const open = useAppSelector((state) => state.creditNotice.open && !!state.auth.accessToken);
  const dispatch = useAppDispatch();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const dismiss = () => dispatch(creditNoticeDismissed());

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    element.showModal();
    title.current?.focus();
    return () => element.close();
  }, [open]);

  return <dialog
    ref={dialog}
    className="credit-notice"
    aria-labelledby={`${id}-title`}
    aria-describedby={`${id}-body`}
    onCancel={(event) => { event.preventDefault(); dismiss(); }}
  >
    <h2 ref={title} id={`${id}-title`} tabIndex={-1}>Not enough credits</h2>
    <p id={`${id}-body`}>Add credits to keep using Prezntly, or view the available plans.</p>
    <div className="credit-notice-actions">
      <button type="button" onClick={dismiss}>Close</button>
      <Link href="/pricing" onClick={dismiss}>View pricing</Link>
      <Link href="/billing?topUp=1" onClick={dismiss}>Add credits</Link>
    </div>
  </dialog>;
}
