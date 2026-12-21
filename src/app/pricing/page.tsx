import { PricingPage } from "@/features/pricing/PricingPage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/pricing",
  "Pricing | Klydie",
  "Compare monthly and yearly prices, monthly credit allowances and workspace sizes for each Klydie plan.",
);

export default function Pricing() { return <PricingPage />; }
