import { PricingPage } from "@/features/pricing/PricingPage";
import { publicPageMetadata } from "@/lib/siteMetadata";

export const metadata = publicPageMetadata(
  "/pricing",
  "Pricing | Prezntly",
  "Compare Prezntly’s monthly credit allowances and prices for preparing decks and presenting live.",
);

export default function Pricing() { return <PricingPage />; }
