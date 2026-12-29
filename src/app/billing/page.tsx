import type { Metadata } from "next";
import { Suspense } from "react";
import { pricingRegion } from "@/features/pricing/pricingRegion";
import { BillingPage } from "@/features/billing/BillingPage";

export const metadata: Metadata = {
  title: "Billing | Klydie",
  robots: { index: false, follow: false },
};

export default async function Billing() {
  const currency = await pricingRegion();
  return <Suspense fallback={<p>Loading billing…</p>}>
    <BillingPage currency={currency} />
  </Suspense>;
}
