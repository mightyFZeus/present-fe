"use client";

import { useState, type FormEvent } from "react";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { signInWithPassword } from "./authThunks";
import "@/features/workspace/sharedWorkspace.css";

export function PasswordSignIn() {
  const store = useAppStore();
  const { isSigningIn: busy, error } = useAppSelector((state) => state.auth);
  const [shown, setShown] = useState(false);
  const feedback = error && <p className="auth-error" role="alert">{error}</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await signInWithPassword(store, {
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    });
    if (!result.error) return form.reset();
    const password = form.elements.namedItem("password");
    if (password instanceof HTMLInputElement) {
      password.value = "";
      password.focus();
    }
  }
  return <>
    {feedback}
    {!shown ? <button className="auth-retry" type="button" disabled={busy} onClick={() => setShown(true)}>
      Sign in with email and password
    </button> : <form className="workspace-auth-form" aria-label="Password sign-in" onSubmit={submit}>
      <label>Email <input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
      <label>Password <input name="password" type="password" autoComplete="current-password" required maxLength={72} /></label>
      <button type="submit" className="button primary" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>}
  </>;
}
