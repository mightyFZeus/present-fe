"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { BrandMark } from "@/components/BrandMark";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { logout } from "./authThunks";
import { confirmNames } from "./onboardingApi";
import "@/features/workspace/sharedWorkspace.css";
import "./auth.css";

export function NameOnboarding() {
  const generation = useAppSelector((state) => state.auth.generation);
  return <NameForm key={generation} />;
}

function NameForm() {
  const store = useAppStore();
  const user = useAppSelector((state) => state.auth.user);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const message = await confirmNames(store, {
        firstName: String(data.get("firstName") ?? ""),
        lastName: String(data.get("lastName") ?? ""),
      });
      if (message) setError(message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <section className="auth-login" aria-labelledby="name-title">
      <Link href="/" className="auth-brand" aria-label="Klydie home"><BrandMark /><span>Klydie</span></Link>
      <h1 id="name-title">Confirm your <em>name</em></h1>
      <form className="workspace-auth-form" aria-labelledby="name-title" onSubmit={submit} aria-busy={busy}>
        <label>First name
          <input name="firstName" autoComplete="given-name" defaultValue={user?.firstName}
            required disabled={busy} />
        </label>
        <label>Last name
          <input name="lastName" autoComplete="family-name" defaultValue={user?.lastName}
            required disabled={busy} />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save and continue"}
        </button>
      </form>
      <button className="auth-retry" type="button" disabled={busy} onClick={() => void store.dispatch(logout())}>
        Sign out
      </button>
    </section>
  </main>;
}
