"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { NameOnboarding } from "@/features/auth/NameOnboarding";
import { BrandMark } from "@/components/BrandMark";
import {
  logout,
  signInWithPassword,
  type WorkspaceInviteCredentials,
} from "@/features/auth/authThunks";
import { request } from "@/lib/api/request";
import { isRecord, unwrapData } from "@/lib/api/responseHelpers";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { workspaceHref, workspaceId } from "./workspaceScope";
import "@/features/auth/auth.css";
import "./sharedWorkspace.css";

type InviteStage = "loading" | "missing" | "sign-in" | "new-password" | "existing-account";

const minimumPasswordLength = 8;

function InvitePasswordField({ label, name, autoComplete, minLength }: {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const action = visible ? "Hide" : "Show";

  return <div className="invite-password-field">
    <label htmlFor={id}>{label}</label>
    <div className="invite-password-input">
      <input id={id} name={name} type={visible ? "text" : "password"}
        autoComplete={autoComplete} autoCapitalize="none" spellCheck={false}
        minLength={minLength} maxLength={72} required />
      <button type="button" className="invite-password-toggle" aria-controls={id}
        aria-label={action + " " + label.toLowerCase()} onClick={() => setVisible((value) => !value)}>
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  </div>;
}

export function WorkspaceInvite() {
  const store = useAppStore();
  const auth = useAppSelector((state) => state.auth);
  const token = useRef("");
  const proof = useRef<WorkspaceInviteCredentials | null>(null);
  const [stage, setStage] = useState<InviteStage>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (window.location.hash) {
      const fragment = window.location.hash.slice(1);
      token.current = /^[a-f0-9]{64}$/.test(fragment) ? fragment : "";
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    let active = true;
    queueMicrotask(() => {
      if (active) setStage(token.current ? "sign-in" : "missing");
    });
    return () => { active = false; };
  }, []);

  function enter(id: unknown) {
    const owner = typeof id === "string" ? workspaceId(id) : "";
    if (!owner) {
      setError("The server returned an invalid workspace.");
      return;
    }
    proof.current = null;
    token.current = "";
    window.location.assign(workspaceHref(owner));
  }

  function restart() {
    proof.current = null;
    setError("");
    setStage("sign-in");
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token.current || busy) return;
    const fields = new FormData(event.currentTarget);
    const credentials = {
      token: token.current,
      email: String(fields.get("email") ?? ""),
      temporaryPassword: String(fields.get("temporaryPassword") ?? ""),
    };
    setError("");
    setBusy(true);
    try {
      const result = await request({
        url: "/v1/users/auth/invite/verify",
        method: "POST",
        data: credentials,
        authenticated: false,
      }, { dispatch: store.dispatch, extra: store.resources, signal: new AbortController().signal });
      if (result.error) {
        setError(result.error.message);
        return;
      }
      const data = unwrapData(result.data);
      if (!isRecord(data) || typeof data.existingAccount !== "boolean") {
        setError("The server could not verify your invitation.");
        return;
      }
      proof.current = credentials;
      setStage(data.existingAccount ? "existing-account" : "new-password");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proof.current || busy) return;
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password") ?? "");
    if (password !== fields.get("confirmation")) {
      setError("Enter the same new password in both fields.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await signInWithPassword(store, { ...proof.current, password });
      if (result.error) setError(result.error);
      else enter(result.workspaceId);
    } finally {
      setBusy(false);
    }
  }

  async function joinExisting() {
    if (!proof.current || !auth.user || busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await request({
        url: "/v1/workspaces/invites/accept",
        method: "POST",
        data: proof.current,
      }, { dispatch: store.dispatch, extra: store.resources, signal: new AbortController().signal });
      if (result.error) {
        setError(result.error.status === 404
          ? "Check that you signed in with the email address on your invitation, and that the invite is active."
          : result.error.message);
        return;
      }
      const data = unwrapData(result.data);
      enter(isRecord(data) ? data.workspaceId : undefined);
    } finally {
      setBusy(false);
    }
  }

  if (stage === "existing-account" && auth.onboardingRequired) return <NameOnboarding />;

  return <main className="auth-page">
    <section className="auth-login" aria-labelledby="invite-title">
      <Link href="/" className="auth-brand"><BrandMark /><span>Klydie</span></Link>
      <h1 id="invite-title">{stage === "new-password" ? "Change your temporary password" : "Join your workspace"}</h1>
      {(stage === "loading" || auth.restoreStatus !== "ready") &&
        <p role="status">Checking your invitation…</p>}
      {stage === "missing" && auth.restoreStatus === "ready" &&
        <p role="alert">Open the invitation link in your email to join.</p>}
      {stage === "sign-in" && auth.restoreStatus === "ready" &&
        <form className="workspace-auth-form" aria-label="Invitation sign-in" onSubmit={verify}>
          <p>Enter the email address and temporary password from your invitation.</p>
          <label>Email <input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
          <InvitePasswordField label="Temporary password" name="temporaryPassword" autoComplete="current-password" />
          <button type="submit" className="button primary" disabled={busy}>
            {busy ? "Checking…" : "Verify invitation"}
          </button>
        </form>}
      {stage === "new-password" &&
        <form className="workspace-auth-form" aria-label="Change your temporary password" onSubmit={changePassword}>
          <p>Choose a new password before entering your workspace. Use at least {minimumPasswordLength} characters.</p>
          <InvitePasswordField label="New password" name="password"
            autoComplete="new-password" minLength={minimumPasswordLength} />
          <InvitePasswordField label="Password confirmation" name="confirmation"
            autoComplete="new-password" minLength={minimumPasswordLength} />
          <button type="submit" className="button primary" disabled={busy}>
            {busy ? "Saving…" : "Save password and join"}
          </button>
          <button type="button" className="auth-retry" disabled={busy} onClick={restart}>Back</button>
        </form>}
      {stage === "existing-account" && (auth.user ? <>
        <p>You’re signed in as <strong>{[auth.user.firstName, auth.user.lastName].filter(Boolean).join(" ") || "a Klydie user"}</strong>. Join with the account that received this invitation.</p>
        <button className="button primary" type="button" disabled={busy} onClick={() => void joinExisting()}>
          {busy ? "Joining…" : "Join workspace"}
        </button>
        <button className="auth-retry" type="button" disabled={busy} onClick={() => {
          setError("");
          void store.dispatch(logout());
        }}>Switch account</button>
      </> : <>
        <p>This email already has an account. Sign in to it, then reopen the link in your invitation email.</p>
        <Link className="button primary" href="/login">Go to sign in</Link>
      </>)}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </section>
  </main>;
}
