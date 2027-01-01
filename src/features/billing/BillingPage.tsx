"use client";

import { skipToken } from "@reduxjs/toolkit/query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { paidSubscription, subscriptionCheckout } from "@/features/analytics/analytics";
import { PasswordSignIn } from "@/features/auth/PasswordSignIn";
import { workspaceBillingHref, workspaceHref, workspaceId } from "@/features/workspace/workspaceScope";
import { GoogleSignIn } from "@/features/auth/GoogleSignIn";
import { NameOnboarding } from "@/features/auth/NameOnboarding";
import { authRouteStatus } from "@/features/auth/authRouteHelpers";
import { useCreditBalanceNotice } from "@/features/credits/useCreditNotices";
import { LandingFooter } from "@/features/landing/LandingFooter";
import { LandingHeader } from "@/features/landing/LandingHeader";
import { landingSans } from "@/features/landing/landingFont";
import { useGetProfileQuery } from "@/features/profile/profileApi";
import { useAppSelector, useAppStore } from "@/store/hooks";
import {
  billingApi,
  billingPlanNames as plans,
  checkoutErrorMessage,
  currentPlanName,
  isBillingReference,
  isHigherPaidPlan,
  isPaidPlan,
  paidPlans,
  type BillingUpgradeQuote,
  useGetBillingPaymentQuery,
  useGetBillingSubscriptionQuery,
  useStartCheckoutMutation,
} from "./billingApi";
import { formatAmount, planAmount, pricingPlans, type Currency } from "@/features/pricing/plans";
import { CreditTopUpCheckout } from "./CreditTopUpCheckout";
import "@/features/auth/auth.css";
import "@/features/landing/landing.css";
import "@/features/pricing/pricing.css";

const numbers = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });

function PaymentStatus({ reference, finished }: { reference: string; finished: boolean }) {
  const router = useRouter();
  const payment = useGetBillingPaymentQuery(reference, { pollingInterval: finished ? 0 : 4_000 });
  const status = payment.currentData?.status;
  const scope = payment.currentData?.workspaceId ?? "";
  const user = useAppSelector((state) => state.auth.user);
  const subscription = useGetBillingSubscriptionQuery(
    !payment.isError && payment.currentData && user
      ? scope ? { actor: user.id, workspaceId: scope } : user.id
      : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const plan = currentPlanName(subscription.isError ? undefined : subscription.currentData);

  useEffect(() => {
    if (status === "paid" && !payment.isError) {
      void paidSubscription(reference);
      router.replace(workspaceHref(scope));
    }
  }, [router, status, scope, payment.isError, reference]);

  return <>
    {payment.isError ? <div>
      <p role="alert">We could not load this payment.</p>
      <button type="button" className="pricing-plan-action" onClick={() => void payment.refetch()}>
        Try again
      </button>
    </div> : status === "paid" ? <p role="status">Payment confirmed. Opening your workspace…</p>
      : status === "review_required" ? <p role="status">
        We received your payment but couldn’t apply it to the original billing period.
        Contact support with reference <strong>{reference}</strong>.
      </p> : status === "superseded" ? <p role="status">This checkout is closed. Start a new checkout.</p>
      : <>
        {plan && <p>Current plan <strong>{plan}</strong></p>}
        <p role="status">Waiting for payment confirmation.</p>
      </>}
    {payment.currentData && !payment.isError && <p>
      <Link href={workspaceBillingHref(scope)}>View billing</Link>
    </p>}
  </>;
}

export function UpgradeReview({ quote, onContinue }: {
  quote: BillingUpgradeQuote;
  onContinue: () => void;
}) {
  return <section aria-labelledby="upgrade-review-title">
    <h2 id="upgrade-review-title">Review your upgrade to {plans[quote.plan]}</h2>
    <p>Pay {quote.amountUsdCents !== undefined
      ? formatAmount(quote.amountUsdCents / 100, "USD")
      : formatAmount(quote.amountKobo / 100, "NGN")} today.</p>
    <p>
      You’ll keep your remaining credits. Once we confirm payment, we’ll add {numbers.format(quote.addedCredits)} extra credits.
    </p>
    <p>Your billing cycle still ends {dates.format(new Date(quote.periodEnd))}.</p>
    <button type="button" className="pricing-plan-action" onClick={onContinue}>
      Continue to payment
    </button>
  </section>;
}

export function BillingPage({ returning = false, currency = "NGN" }: { returning?: boolean; currency?: Currency }) {
  const store = useAppStore();
  const auth = useAppSelector((state) => state.auth);
  const search = useSearchParams();
  const status = authRouteStatus(auth);
  const topUp = !returning && search.get("topUp") === "1";
  const requestedScope = search.get("workspace");
  const scope = workspaceId(requestedScope);
  const validScope = requestedScope === null || (!!scope && search.getAll("workspace").length === 1);
  const owner = status === "authenticated" && validScope ? auth.user?.id : undefined;
  const explicitReference = search.get("reference") ?? search.get("trxref");
  const subscription = useGetBillingSubscriptionQuery(
    owner && (!topUp || scope) && (!returning || !explicitReference)
      ? scope ? { actor: owner, workspaceId: scope } : owner
      : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const [startCheckout, checkout] = useStartCheckoutMutation();
  const [review, setReview] = useState<{
    generation: number;
    scope: string;
    quote: BillingUpgradeQuote;
    authorizationUrl: string;
  }>();
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const selected = search.get("plan");
  const current = subscription.currentData;
  const profile = useGetProfileQuery(
    !scope && !returning && !topUp && owner && current?.status === "active" ? owner : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  useCreditBalanceNotice(!profile.isFetching && !profile.isError
    ? profile.currentData?.remainingCredits
    : undefined);
  const subscriptionPlan = isPaidPlan(current?.plan) ? current.plan : null;
  const plan = isPaidPlan(selected) ? selected : subscriptionPlan;
  const activePlan = current?.status === "active" ? subscriptionPlan : null;
  const upgrade = !!activePlan && !!plan && isHigherPaidPlan(activePlan, plan);
  const upgradeOptions = activePlan ? paidPlans.filter((target) =>
    isHigherPaidPlan(activePlan, target)) : [];
  const currentReview = upgrade && review?.generation === auth.generation && review.scope === scope &&
    review.quote.plan === plan && review.quote.fromPlan === activePlan ? review : undefined;
  const reference = explicitReference ?? current?.pendingReference;
  const payment = billingApi.endpoints.getBillingPayment.useQueryState(
    owner && returning && isBillingReference(reference) ? reference : skipToken,
  );
  // A replaced checkout can still receive a late confirmation from Paystack.
  const finished = payment.currentData?.status === "paid" || payment.currentData?.status === "review_required";
  const workspace = owner ? workspaceHref(payment.currentData?.workspaceId ?? scope) : undefined;
  const monthly = plan && pricingPlans.find((entry) => entry.name === plans[plan]);
  const title = returning ? "Payment status" : topUp ? "Add credits" : scope ? "Workspace billing" : "Billing";

  async function openCheckout() {
    if (!owner || !plan || checkout.isLoading) return;
    const generation = auth.generation;
    setReview(undefined);
    setCheckoutMessage("");
    const payment = await startCheckout({ plan, workspaceId: scope, currency });
    if (!payment.data || store.getState().auth.generation !== generation) return;
    const quote = payment.data.upgrade;
    if (quote) {
      if (!upgrade || quote.fromPlan !== activePlan || quote.plan !== plan) {
        setCheckoutMessage("Your plan or billing cycle changed. Check your billing details and try again.");
        void subscription.refetch();
        return;
      }
      setReview({ generation, scope, quote, authorizationUrl: payment.data.authorizationUrl });
      return;
    }
    if (upgrade) {
      setCheckoutMessage("Your plan or billing cycle changed. Check your billing details and try again.");
      void subscription.refetch();
      return;
    }
    await subscriptionCheckout(payment.data.reference);
    if (store.getState().auth.generation !== generation) return;
    checkout.reset();
    window.location.assign(payment.data.authorizationUrl);
  }

  function confirmUpgrade() {
    if (!currentReview || store.getState().auth.generation !== currentReview.generation) return;
    if (Date.parse(currentReview.quote.periodEnd) <= Date.now()) {
      setReview(undefined);
      setCheckoutMessage("This billing cycle ended. Choose a plan for your next cycle.");
      void subscription.refetch();
      return;
    }
    checkout.reset();
    window.location.assign(currentReview.authorizationUrl);
  }

  if (status === "onboarding") return <NameOnboarding />;

  return <div className={`present-landing pricing-page billing-page ${landingSans.variable}`}>
    <LandingHeader workspace={workspace} />
    <main className="landing-shell billing-main" aria-labelledby="billing-title">
      <div className="billing-intro">
        <h1 id="billing-title">{title}</h1>
        <p>{returning ? "Check whether your payment went through." :
          topUp ? "Add to your balance and keep your current plan." :
          "Review your plan, credit balance and next payment."}</p>
      </div>
      <div className="billing-sheet">
        {status === "restoring" && <p role="status">Loading your account…</p>}
        {status === "unauthenticated" && <section className="auth-page billing-sign-in">
          <div>
            {!topUp && !returning && monthly && <p className="billing-plan-name">{monthly.name} plan</p>}
            <p>{returning ? "Sign in to see your payment status." : "Sign in to continue to checkout."}</p>
            <GoogleSignIn />
            <PasswordSignIn />
          </div>
        </section>}
        {status === "authenticated" && !validScope && <p role="alert">Choose a valid workspace.</p>}
        {status === "authenticated" && returning && isBillingReference(reference) &&
          <PaymentStatus reference={reference} finished={finished} />}
        {status === "authenticated" && returning && !isBillingReference(reference) &&
          <p role="alert">The payment reference is missing or invalid.</p>}
        {owner && topUp && (!scope || (current && !subscription.isError)) && <CreditTopUpCheckout key={currency} workspaceId={scope} currency={currency} />}
        {owner && !returning && subscription.isError &&
          <p role="alert">{scope ? "You need workspace billing access to continue." : "We could not load your subscription."}</p>}
        {owner && (!topUp || scope) && !returning && !current && subscription.isFetching && <p role="status">Loading your plan…</p>}
        {owner && !returning && !topUp && current && !subscription.isError && <div>
          {scope && <p><Link href={workspaceBillingHref(scope, { topUp: "1" })}>Add workspace credits</Link></p>}
          <p className="billing-plan-name">{currentPlanName(current)} plan</p>
          {current.plan && current.status === "pending" && <p>Payment pending for {plans[current.plan]}.</p>}
          {current.plan && current.status === "expired" && <p>Your previous plan was {plans[current.plan]}.</p>}
          {current.periodStart && <p>Cycle started {dates.format(new Date(current.periodStart))}.</p>}
          {current.periodEnd && <p>
            {current.status === "expired" ? "Cycle ended" : "Next payment due"} {dates.format(new Date(current.periodEnd))}.
          </p>}
          {current.status === "active" &&
            <p>{numbers.format(current.remainingCredits)} subscription credits remaining</p>}
          {current.pendingReference && <p><Link href={`/billing/return?reference=${current.pendingReference}`}>
            View pending payment
          </Link></p>}
          {monthly && current.status !== "active" && <p className="billing-amount">
            {monthly.name} · {formatAmount(planAmount(monthly, currency), currency)} per month
          </p>}
          {plan && current.status !== "active" &&
            <button className="pricing-plan-action" type="button" onClick={() => void openCheckout()}
              disabled={checkout.isLoading}>
              {checkout.isLoading ? "Opening checkout…" : `Pay for ${plans[plan]}`}
            </button>}
          {!upgrade && upgradeOptions.length > 0 && <p className="billing-upgrades">
            {upgradeOptions.map((target) => <Link className="pricing-plan-action"
              href={workspaceBillingHref(scope, { plan: target })} key={target}>
              Upgrade to {plans[target]}
            </Link>)}
          </p>}
          {upgrade && !currentReview && <button className="pricing-plan-action" type="button"
            onClick={() => void openCheckout()} disabled={checkout.isLoading}>
            {checkout.isLoading ? "Loading your quote…" : `Review upgrade to ${plans[plan]}`}
          </button>}
          {currentReview && <UpgradeReview quote={currentReview.quote} onContinue={confirmUpgrade} />}
          {checkoutMessage && <p role="alert">{checkoutMessage}</p>}
          {checkout.isError && <p role="alert">
            {checkoutErrorMessage(checkout.error)}
          </p>}
        </div>}
        {!returning && <p><Link href={topUp ? workspaceBillingHref(scope) : scope ? workspaceHref(scope) : "/pricing"}>
          {topUp ? "View billing" : scope ? "Back to workspace" : "View plans"}
        </Link></p>}
      </div>
    </main>
    <LandingFooter compact workspace={workspace} />
  </div>;
}
