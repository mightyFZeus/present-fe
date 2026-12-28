"use client";

import type { ReactNode } from "react";
import { NameOnboarding } from "./NameOnboarding";
import { useAuthRoute } from "./useAuthRoute";
import "./auth.css";

export function AuthGate({ children }: { children: ReactNode }) {
  const status = useAuthRoute("workspace");
  if (status === "onboarding") return <NameOnboarding />;
  if (status !== "authenticated") return <main className="auth-page" aria-busy="true"><p className="auth-pending" role="status">{status === "restoring" ? "Checking your sign-in…" : "Opening sign-in…"}</p></main>;
  return children;
}
