import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function LandingHeader({ workspace }: { workspace?: string } = {}) {
  return <header className="landing-shell landing-header">
    <Link href="/" className="landing-brand" aria-label="Prezntly home">
      <BrandMark /><span>Prezntly</span>
    </Link>
    <nav className="landing-navigation" aria-label="Main navigation">
      <Link href="/#features" className="landing-features-link">Features</Link>
      <Link href="/#how-it-works" className="landing-how-link">How it works</Link>
      <Link href="/pricing">Pricing</Link>
      <Link href="/#questions" className="landing-questions-link">Questions</Link>
      <Link href={workspace ?? "/login"} className="landing-sign-in">{workspace ? "Workspace" : "Log in"} <ArrowUpRight size={16} aria-hidden="true" /></Link>
    </nav>
  </header>;
}
