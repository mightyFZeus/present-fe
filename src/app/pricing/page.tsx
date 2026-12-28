import { PricingPage } from "@/features/pricing/PricingPage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/pricing",
  "Pricing | Klydie",
  "Compare monthly prices, live presentation hours, document pages and team sizes. Try Klydie or ask about a custom plan.",
);

export default function Pricing() { return <PricingPage />; }
