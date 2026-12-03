import { PricingPage } from "@/features/pricing/PricingPage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/pricing",
  "Pricing | Prezntly",
  "Compare Prezntly plans for voice-controlled presentations. See what you can do with the free Rehearsal plan and explore planned options for teams.",
);

export default function Pricing() { return <PricingPage />; }
