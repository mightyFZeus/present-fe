import type { Metadata } from "next";
import { Suspense } from "react";
import { BillingPage } from "@/features/billing/BillingPage";

export const metadata: Metadata = {
  title: "Payment Status | Prezntly",
  robots: { index: false, follow: false },
};

export default function BillingReturn() {
  return <Suspense fallback={<p>Loading your payment…</p>}><BillingPage returning /></Suspense>;
}
