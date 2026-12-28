import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function LandingFooter({ compact = false, workspace }: { compact?: boolean; workspace?: string }) {
  return <footer className="landing-footer">
    {!compact && <div className="landing-shell landing-closing">
      <h2>Your next presentation<br />is <em>hands-free.</em></h2>
      <Link href="/login" className="landing-primary-link">
        Start presenting free <ArrowUpRight size={19} aria-hidden="true" />
      </Link>
    </div>}
    <div className="landing-shell landing-footer-bar">
      <Link href="/" className="landing-brand" aria-label="Klydie home"><BrandMark /><span>Klydie</span></Link>
      <nav aria-label="Footer navigation">
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/#features">Features</Link>
        <Link href="/#questions">Questions</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/support">Support</Link>
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/terms">Terms of use</Link>
        <Link href={workspace ?? "/login"}>Workspace</Link>
      </nav>
    </div>
  </footer>;
}
