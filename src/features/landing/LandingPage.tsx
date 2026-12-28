import "./landing.css";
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
    </main>
    <LandingFooter />
  </div>;
}
