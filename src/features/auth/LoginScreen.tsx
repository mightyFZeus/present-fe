"use client";

import { BrandMark } from "@/components/BrandMark";

import Link from "next/link";
import { PasswordSignIn } from "./PasswordSignIn";
import { GoogleSignIn } from "./GoogleSignIn";
import { NameOnboarding } from "./NameOnboarding";
import { useAuthRoute } from "./useAuthRoute";
import "./auth.css";

export function LoginScreen() {
  const status = useAuthRoute("login");
  if (status === "onboarding") return <NameOnboarding />;
  return <main className="auth-page">
    <section className="auth-login" aria-labelledby="login-title">
      <Link href="/" className="auth-brand" aria-label="Klydie home"><BrandMark /><span>Klydie</span></Link>
      <h1 id="login-title">Sign in to your <em>workspace</em></h1>
      {status === "unauthenticated" ? <><GoogleSignIn /><PasswordSignIn /></> : <p className="auth-pending" role="status">{status === "restoring" ? "Checking your sign-in…" : "Opening your workspace…"}</p>}
      <nav className="auth-help" aria-label="Help and policies">
        <Link href="/support">Support</Link>
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/terms">Terms of use</Link>
      </nav>
    </section>
  </main>;
}
