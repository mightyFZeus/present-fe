import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Contact } from "@/features/landing/Contact";
import { PublicPage } from "@/features/landing/GuidePage";
import { SupportTopics } from "@/features/landing/SupportTopics";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/support",
  "Support center | Klydie",
  "Get help with document uploads, slide matching, phone microphones, account access, payments and credits. Contact Klydie support or sales.",
);

export default function SupportPage() {
  return <PublicPage page="support">
    <SupportTopics />
    <section className="landing-shell support-contact" aria-label="Contact Klydie">
      <div>
        <h2>Still need <em>help?</em></h2>
        <p>Tell us what happened. Include any error message, the device you used and your browser.
          Leave out passwords, pairing codes, private slides and bank details.</p>
        <Contact purpose="support" className="landing-primary-link">
          Email support <ArrowUpRight size={18} aria-hidden="true" />
        </Contact>
      </div>
      <div>
        <h2>Need a <em>custom plan?</em></h2>
        <p>Tell us how many people present on your team and how often.</p>
        <div>
          <Contact purpose="sales" className="landing-primary-link">
            Contact sales <ArrowUpRight size={18} aria-hidden="true" />
          </Contact>
          <Link href="/pricing">Compare plans</Link>
        </div>
      </div>
    </section>
  </PublicPage>;
}
