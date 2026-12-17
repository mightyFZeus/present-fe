import { PricingPage } from "@/features/pricing/PricingPage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/pricing",
  "Pricing | Prezntly",
  "Compare monthly and yearly prices, monthly credit allowances and workspace sizes for each Prezntly plan.",
);

export default function Pricing() { return <PricingPage />; }
