import type { Metadata } from "next";
import { LoginScreen } from "@/features/auth/LoginScreen";

export const metadata: Metadata = {
  title: "Sign in | Klydie",
  description: "Sign in to Klydie with Google.",
  robots: { index: false, follow: false },
};

export default function LoginPage() { return <LoginScreen />; }
