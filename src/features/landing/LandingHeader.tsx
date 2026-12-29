import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { NavigationMenu } from "./NavigationMenu";
import { ResourceMenu } from "./ResourceMenu";
import { audiences } from "./resourceContent";

export function LandingHeader({ workspace }: { workspace?: string } = {}) {
  return <header className="landing-shell landing-header">
    <Link href="/" className="landing-brand" aria-label="Klydie home">
      <BrandMark /><span>Klydie</span>
    </Link>
    <nav className="landing-navigation" aria-label="Main navigation">
      <NavigationMenu>
        <Link href="/#how-it-works" className="landing-how-link">How it works</Link>
        <Link href="/#features" className="landing-features-link">Features</Link>
        <Link href="/pricing">Pricing</Link>
        <ResourceMenu>
          <Link href="/resources">
            <strong>All guides</strong>
            <span>Prepare a PDF or PowerPoint deck, pair your phone and practice switching slides as you explain each point.</span>
          </Link>
          {audiences.map(({ path, role, description }) => <Link key={path} href={path}>
            <strong>{role}</strong>
            <span>{description}</span>
          </Link>)}
        </ResourceMenu>
        <Link href="/support">Support</Link>
      </NavigationMenu>
      <Link href={workspace ?? "/login"} className="landing-sign-in">{workspace ? "Workspace" : "Log in"} <ArrowUpRight size={16} aria-hidden="true" /></Link>
    </nav>
  </header>;
}
