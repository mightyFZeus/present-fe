import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function LandingFooter({ compact = false, workspace }: { compact?: boolean; workspace?: string }) {
  return <footer className="landing-footer">
    {!compact && <div className="landing-shell landing-closing">
      <h2>Ready to <em>present?</em></h2>
      <div><Link href="/login" className="landing-primary-link">Start presenting <ArrowUpRight size={19} aria-hidden="true" /></Link></div>
    </div>}
    <div className="landing-shell landing-footer-bar">
      <Link href="/" className="landing-brand" aria-label="Prezntly home"><BrandMark /><span>Prezntly</span></Link>
      <nav aria-label="Footer navigation">
        <Link href="/#features">Features</Link>
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/#questions">Questions</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href={workspace ?? "/login"}>Workspace</Link>
      </nav>
    </div>
  </footer>;
}
