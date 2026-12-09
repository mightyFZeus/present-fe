"use client";

import { skipToken } from "@reduxjs/toolkit/query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { GoogleSignIn } from "@/features/auth/GoogleSignIn";
import { authRouteStatus } from "@/features/auth/authRouteHelpers";
import { useCreditBalanceNotice } from "@/features/credits/useCreditNotices";
import { LandingFooter } from "@/features/landing/LandingFooter";
import { LandingHeader } from "@/features/landing/LandingHeader";
import { landingSans } from "@/features/landing/landingFont";
import { useGetProfileQuery } from "@/features/profile/profileApi";
import { useAppSelector } from "@/store/hooks";
import {
  billingApi,
  isBillingReference,
  isPaidPlan,
  useGetBillingPaymentQuery,
  useGetBillingSubscriptionQuery,
  useStartCheckoutMutation,
} from "./billingApi";
import { CreditTopUpCheckout } from "./CreditTopUpCheckout";
import "@/features/auth/auth.css";
import "@/features/landing/landing.css";
import "@/features/pricing/pricing.css";

const numbers = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });
const plans = { starter: "Starter", pro: "Pro", business: "Business" } as const;

function PaymentStatus({ reference }: { reference: string }) {
  const router = useRouter();
  const prior = billingApi.endpoints.getBillingPayment.useQueryState(reference);
  // Paystack can confirm a late payment after a checkout is replaced.
  const paid = prior.currentData?.status === "paid";
  const payment = useGetBillingPaymentQuery(reference, { pollingInterval: paid ? 0 : 4_000 });
  const status = payment.currentData?.status;

  useEffect(() => {
    if (status === "paid") router.replace("/workspace");
  }, [router, status]);

  if (payment.isError) {
    return <div>
      <p role="alert">We could not load this payment.</p>
      <button type="button" className="pricing-plan-action" onClick={() => void payment.refetch()}>
        Try again
      </button>
    </div>;
  }
  if (status === "paid") {
    return <p role="status">Payment confirmed. Opening your workspace…</p>;
  }
  if (status === "superseded") {
    return <p role="status">This checkout is closed. Start a new checkout.</p>;
  }
  return <p role="status">Waiting for Paystack to confirm your payment.</p>;
}

export function BillingPage({ returning = false }: { returning?: boolean }) {
  const auth = useAppSelector((state) => state.auth);
  const search = useSearchParams();
  const status = authRouteStatus(auth);
  const topUp = !returning && search.get("topUp") === "1";
  const owner = status === "authenticated" ? auth.user?.id : undefined;
  const subscription = useGetBillingSubscriptionQuery(
    !topUp && owner ? owner : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const [startCheckout, checkout] = useStartCheckoutMutation();
  const selected = search.get("plan");
  const current = subscription.currentData;
  const profile = useGetProfileQuery(
    !returning && !topUp && owner && current?.status === "active" ? owner : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  useCreditBalanceNotice(!profile.isFetching && !profile.isError
    ? profile.currentData?.remainingCredits
    : undefined);
  const plan = isPaidPlan(selected) ? selected : current?.plan;
  const reference = search.get("reference") ?? search.get("trxref") ?? current?.pendingReference;
  const title = returning ? "Payment status" : topUp ? "Add credits" : "Billing";

  async function openCheckout() {
    if (!plan || checkout.isLoading) return;
    const payment = await startCheckout(plan);
    if ("data" in payment && payment.data) {
      checkout.reset();
      window.location.assign(payment.data.authorizationUrl);
    }
  }

  return <div className={`present-landing pricing-page ${landingSans.variable}`}>
    <LandingHeader />
    <main className="landing-shell pricing-intro" aria-labelledby="billing-title">
      <h1 id="billing-title">{title}</h1>
      {status === "restoring" && <p role="status">Loading your account…</p>}
      {status === "unauthenticated" && <section className="auth-page billing-sign-in">
        <div>
          <p>{returning ? "Sign in to see your payment status." : "Sign in to continue to checkout."}</p>
          <GoogleSignIn />
        </div>
      </section>}
      {status === "authenticated" && returning && isBillingReference(reference) &&
        <PaymentStatus reference={reference} />}
      {status === "authenticated" && returning && !isBillingReference(reference) &&
        <p role="alert">The payment reference is missing or invalid.</p>}
      {status === "authenticated" && topUp && <CreditTopUpCheckout />}
      {status === "authenticated" && !returning && !topUp && subscription.isError &&
        <p role="alert">We could not load your subscription.</p>}
      {status === "authenticated" && !returning && !topUp && current && <div>
        {current.plan && <p>{plans[current.plan]} plan · {current.status}</p>}
        {current.periodStart && <p>Cycle started {dates.format(new Date(current.periodStart))}.</p>}
        {current.periodEnd && <p>Next payment due {dates.format(new Date(current.periodEnd))}.</p>}
        {current.status === "active" &&
          <p>{numbers.format(current.remainingCredits)} subscription credits remaining</p>}
        {current.pendingReference && <p><Link href={`/billing/return?reference=${current.pendingReference}`}>
          View pending payment
        </Link></p>}
        {plan && current.status !== "active" &&
          <button className="pricing-plan-action" type="button" onClick={() => void openCheckout()}
            disabled={checkout.isLoading}>
            {checkout.isLoading ? "Opening Paystack…" : `Pay for ${plans[plan]}`}
          </button>}
        {checkout.isError && <p role="alert">
          {checkout.error && "message" in checkout.error ? checkout.error.message : "Checkout is unavailable."}
        </p>}
      </div>}
      <p><Link href={returning || topUp ? "/billing" : "/pricing"}>
        {returning || topUp ? "View billing" : "View plans"}
      </Link></p>
    </main>
    <LandingFooter />
  </div>;
}
