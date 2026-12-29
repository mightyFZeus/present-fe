import "./landing.css";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { siteMarkPath } from "@/lib/siteMetadata";
import { LandingMotion } from "./LandingMotion";
import { landingSans } from "./landingFont";
import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { LandingBenefits } from "./LandingBenefits";
import { AutomaticFollowingSection } from "./AutomaticFollowingSection";
import { HowItWorks, PrivacySection, UseCasesSection } from "./LandingSections";
import { PresenterControlsSection } from "./PresenterControlsSection";
import { LandingFaq } from "./LandingFaq";
import { LandingFooter } from "./LandingFooter";

export function LandingPage() {
  return <div className={[
    "present-landing",
    landingSans.variable,
  ].join(" ")}>
    <a className="landing-skip-link" href="#main-content">Skip to content</a>
    <LandingMotion />
    <div className="landing-navbar">
      <LandingHeader />
    </div>
    <main id="main-content" tabIndex={-1}>
      <LandingHero />
      <AutomaticFollowingSection />
      <HowItWorks />
      <LandingBenefits />
      <PresenterControlsSection />
      <UseCasesSection />
      <PrivacySection />
      <LandingFaq />
      <aside className="product-hunt-card" aria-label="Klydie on Product Hunt">
        <Image unoptimized src={siteMarkPath} alt="" width={64} height={64} />
        <div>
          <strong>Klydie</strong>
          <p>Speak naturally. Your slides follow.</p>
        </div>
        <a
          className="landing-primary-link"
          href="https://www.producthunt.com/products/klydie?embed=true&utm_source=embed&utm_medium=post_embed"
          target="_blank"
          rel="noopener noreferrer"
        >
          Check it out on Product Hunt <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </aside>
    </main>
    <LandingFooter />
  </div>;
}
