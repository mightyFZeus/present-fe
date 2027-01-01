import { BrandMark } from "@/components/BrandMark";
import { welcomeCredits } from "@/features/pricing/plans";
import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { contactEmail } from "./Contact";
import { audiences } from "./resourceContent";

const socialProfiles = [
  { name: "X", href: "https://x.com/klydiep" },
  { name: "Instagram", href: "https://www.instagram.com/klydiep/" },
  { name: "TikTok", href: "https://www.tiktok.com/@klydiep6" },
  { name: "Facebook", href: "https://www.facebook.com/klydiep" },
];

export function LandingFooter({ compact = false, workspace }: { compact?: boolean; workspace?: string }) {
  return <footer className="landing-footer">
    {!compact && <div className="landing-shell landing-closing">
      <h2>Your next presentation<br />is <em>hands-free.</em></h2>
      <p>Get {welcomeCredits} free credits to rehearse with your own slides.</p>
      <a href="/login" className="landing-primary-link">
        Start presenting free <ArrowUpRight size={19} aria-hidden="true" />
      </a>
    </div>}
    <div className="landing-shell">
      <div className="footer-directory">
        <div className="footer-brand">
          <Link href="/" className="landing-brand" aria-label="Klydie home"><BrandMark /><span>Klydie</span></Link>
          <p>Speak naturally.<br /><em>Your slides follow.</em></p>
          <a className="footer-email" href={`mailto:${contactEmail}`}>
            <Mail size={17} aria-hidden="true" />{contactEmail}
          </a>
        </div>
        <nav aria-label="Footer navigation">
          <section>
            <h2>Product</h2>
            <ul>
              <li><Link href="/#how-it-works">How it works</Link></li>
              <li><Link href="/#features">Features</Link></li>
              <li><Link href="/pricing">Pricing</Link></li>
              <li><a href={workspace ?? "/login"}>Workspace</a></li>
            </ul>
          </section>
          <section>
            <h2>Klydie for</h2>
            <ul className="footer-audiences">
              {audiences.map(({ path, role }) => <li key={path}><Link href={path}>{role}</Link></li>)}
            </ul>
          </section>
          <section>
            <h2>Help &amp; guides</h2>
            <ul>
              <li><Link href="/resources">Resources</Link></li>
              <li><Link href="/resources/phone-as-microphone">Phone mic guide</Link></li>
              <li><Link href="/#questions">FAQs</Link></li>
              <li><Link href="/support">Support</Link></li>
            </ul>
          </section>
          <section>
            <h2>Follow us</h2>
            <ul>
              {socialProfiles.map(({ name, href }) => <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name} (opens in a new tab)`}>
                  {name}<ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </li>)}
            </ul>
          </section>
        </nav>
      </div>
      <div className="footer-legal">
        <span>© {new Date().getFullYear()} Klydie</span>
        <nav aria-label="Legal">
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of use</Link>
          <a href="/privacy#cookies">Privacy settings</a>
        </nav>
      </div>
    </div>
  </footer>;
}
