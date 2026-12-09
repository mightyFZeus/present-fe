import type { Metadata } from "next";
import { Suspense } from "react";
import { BillingPage } from "@/features/billing/BillingPage";

export const metadata: Metadata = {
  title: "Billing | Prezntly",
  robots: { index: false, follow: false },
};

export default function Billing() {
  return <Suspense fallback={<p>Loading billing…</p>}><BillingPage /></Suspense>;
}
