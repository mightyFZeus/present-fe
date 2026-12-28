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
        <p>Tell us what happened, which device and browser you used, and any error message.
          Leave out passwords, pairing codes, private slides and bank details.</p>
        <Contact purpose="support" className="landing-primary-link" />
      </div>
      <div>
        <h2>Need a <em>custom plan?</em></h2>
        <p>Tell us how many presenters you have and how often they go live.</p>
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
