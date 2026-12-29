import { pricingRegion } from "@/features/pricing/pricingRegion";
import { PricingPage } from "@/features/pricing/PricingPage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/pricing",
  "Pricing | Klydie",
  "Compare Klydie plans by monthly price, included credits and team size. Start free with your own slides or choose a plan for your team.",
);

export default async function Pricing() {
  const currency = await pricingRegion();
  return <PricingPage currency={currency} />;
}
