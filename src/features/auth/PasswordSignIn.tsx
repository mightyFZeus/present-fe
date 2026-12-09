"use client";

import { useState, type FormEvent } from "react";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { signInWithPassword } from "./authThunks";
import "@/features/workspace/sharedWorkspace.css";

export function PasswordSignIn() {
  const store = useAppStore();
  const busy = useAppSelector((state) => state.auth.isSigningIn);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState("");
  if (!shown) return <button className="auth-retry" type="button" disabled={busy} onClick={() => setShown(true)}>
    Sign in with email and password
  </button>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    const result = await signInWithPassword(store, {
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    });
    if (result.error) setError(result.error);
    form.reset();
  }
  return <form className="workspace-auth-form" aria-label="Password sign-in" onSubmit={submit}>
    <label>Email <input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
    <label>Password <input name="password" type="password" autoComplete="current-password" required maxLength={72} /></label>
    <button type="submit" className="button primary" disabled={busy}>
      {busy ? "Signing in…" : "Sign in"}
    </button>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </form>;
}
