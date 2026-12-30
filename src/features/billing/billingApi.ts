import { workspaceId as validWorkspaceId } from "@/features/workspace/workspaceScope";
import { invalidResponse, isRecord, uuid } from "@/lib/api/responseHelpers";
import type { ApiRuntime } from "@/lib/api/ApiRuntime";
import { planAmount, pricingPlans, type Currency } from "@/features/pricing/plans";
import { api } from "@/store/services/api";

export const paidPlans = ["starter", "pro", "business"] as const;
export type PaidPlan = typeof paidPlans[number];

export const billingPlanNames = {
  starter: "Starter",
  pro: "Pro",
  business: "Business",
  custom: "Custom",
} as const;

export function isPaidPlan(plan: unknown): plan is PaidPlan {
  return paidPlans.some((paidPlan) => paidPlan === plan);
}

export function isHigherPaidPlan(current: PaidPlan, target: PaidPlan) {
  return paidPlans.indexOf(target) > paidPlans.indexOf(current);
}

export function isBillingReference(value: unknown): value is string {
  return typeof value === "string" &&
    /^(?:prezntly|(?:klydie|prezntly)-topup)-[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/.test(value);
}

export type BillingUpgradeQuote = {
  fromPlan: PaidPlan;
  plan: PaidPlan;
  addedCredits: number;
  periodEnd: string;
} & ({ amountKobo: number; amountUsdCents?: never } | { amountUsdCents: number; amountKobo?: never });

interface Checkout {
  currency: Currency;
  amountMinor: number;
  reference: string;
  authorizationUrl: string;
  upgrade?: BillingUpgradeQuote;
}

interface Subscription {
  status: "none" | "pending" | "active" | "expired";
  plan: PaidPlan | "custom" | null;
  periodStart: string | null;
  periodEnd: string | null;
  remainingCredits: number;
  pendingReference: string | null;
}

export function checkoutErrorMessage(error?: { message?: string }) {
  switch (error?.message) {
    case "Paystack received your payment. Waiting for confirmation.":
      return "Your payment went through. Please wait for confirmation and don’t pay again.";
    case "use the same Paystack payment mode as the original plan payment":
      return "We couldn’t match the original payment to your plan. Contact support before upgrading.";
    default:
      return error?.message || "Checkout is unavailable.";
  }
}

export function currentPlanName(subscription: Subscription | undefined) {
  if (!subscription) return undefined;
  if (subscription.status !== "active") return "Free";
  return subscription.plan ? billingPlanNames[subscription.plan] : undefined;
}

interface Payment {
  workspaceId?: string;
  reference: string;
  status: "pending" | "paid" | "superseded" | "review_required";
}

export function isCheckout(value: unknown, kind?: "subscription" | "topup"): value is Checkout {
  if (!isRecord(value) || !isBillingReference(value.reference) ||
      (kind !== undefined && value.reference.includes("-topup-") !== (kind === "topup")) ||
      (value.currency !== "NGN" && value.currency !== "USD") ||
      typeof value.amountMinor !== "number" || !Number.isSafeInteger(value.amountMinor) || value.amountMinor <= 0 ||
      typeof value.authorizationUrl !== "string" ||
      (value.upgrade !== undefined && (!isUpgradeQuote(value.upgrade) ||
        (value.currency === "USD" ? value.upgrade.amountUsdCents : value.upgrade.amountKobo) !== value.amountMinor))) return false;
  try {
    const url = new URL(value.authorizationUrl);
    return url.protocol === "https:" && url.host === "checkout.paystack.com" &&
      !url.username && !url.password && url.pathname !== "/";
  } catch {
    return false;
  }
}

function isUpgradeQuote(value: unknown): value is BillingUpgradeQuote {
  if (!isRecord(value)) return false;
  const { fromPlan, plan, amountKobo, amountUsdCents, addedCredits, periodEnd } = value;
  const amount = amountUsdCents ?? amountKobo;
  return isPaidPlan(fromPlan) && isPaidPlan(plan) && isHigherPaidPlan(fromPlan, plan) &&
    (amountKobo === undefined) !== (amountUsdCents === undefined) &&
    typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0 &&
    typeof addedCredits === "number" && Number.isFinite(addedCredits) && addedCredits > 0 &&
    typeof periodEnd === "string" && isDate(periodEnd);
}

function isDate(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && Number.isFinite(Date.parse(value)));
}

function isSubscription(value: unknown): value is Subscription {
  if (!isRecord(value)) return false;
  const { status, plan, periodStart, periodEnd, remainingCredits, pendingReference } = value;
  return (status === "none" || status === "pending" || status === "active" || status === "expired") &&
    (plan === null || plan === "custom" || isPaidPlan(plan)) && isDate(periodStart) && isDate(periodEnd) &&
    typeof remainingCredits === "number" && Number.isFinite(remainingCredits) &&
    remainingCredits >= 0 && (pendingReference === null || isBillingReference(pendingReference));
}

function isPayment(value: unknown, reference: string): value is Payment {
  if (!isRecord(value) || value.reference !== reference ||
      (value.workspaceId !== undefined &&
        (typeof value.workspaceId !== "string" || !validWorkspaceId(value.workspaceId)))) return false;
  return value.status === "pending" || value.status === "paid" ||
    value.status === "superseded" || value.status === "review_required";
}

type SubscriptionQuery = string | { actor: string; workspaceId: string };

function billingPath(workspaceId?: string) {
  return workspaceId ? "/v1/workspaces/" + uuid(workspaceId) + "/billing" : "/v1/billing";
}

type TopUp = { workspaceId?: string } & ({ amountUsd: number } | { amountNaira: number });

async function proofForCheckout(runtime: ApiRuntime, currency: Currency, signal: AbortSignal) {
  const { generation, user } = runtime.auth();
  if (!user) return;
  try {
    // Request only a short-lived price proof from our own Worker. No bearer token goes there.
    const { data } = await runtime.client.post("/api/pricing-proof", null, {
      baseURL: "/",
      signal,
      headers: { "x-klydie-buyer": user.id },
    });
    if (runtime.isCurrent(generation) && !signal.aborted && data?.currency === currency &&
        typeof data.pricingProof === "string" && data.pricingProof.length > 0) {
      return data.pricingProof as string;
    }
  } catch {
    return;
  }
}

const pricingError = { status: 409, message: "We couldn’t confirm your price. Reload billing and try again." };

export const billingApi = api.injectEndpoints({
  endpoints: (build) => ({
    startCheckout: build.mutation<Checkout, PaidPlan | { plan: PaidPlan; workspaceId?: string; currency: Currency }>({
      async queryFn(args, _api, _options, baseQuery) {
        const { plan, workspaceId, currency } = typeof args === "string"
          ? { plan: args, workspaceId: undefined, currency: "NGN" as const } : args;
        const pricingProof = await proofForCheckout(_api.extra as ApiRuntime, currency, _api.signal);
        if (!pricingProof) return { error: pricingError };
        const result = await baseQuery({
          url: billingPath(workspaceId) + "/checkout",
          method: "POST",
          data: { plan, currency, pricingProof },
        });
        if (result.error) return { error: result.error };
        const checkout = result.data;
        if (!isCheckout(checkout, "subscription")) {
          return { error: invalidResponse() };
        }
        const monthly = pricingPlans.find(entry => entry.name === billingPlanNames[plan]);
        if (checkout.currency !== currency || (checkout.upgrade
          ? checkout.upgrade.plan !== plan
          : !monthly || checkout.amountMinor !== planAmount(monthly, currency) * 100)) {
          return { error: pricingError };
        }
        return { data: checkout };
      },
    }),
    startCreditTopUp: build.mutation<Checkout, number | TopUp>({
      async queryFn(args, _api, _options, baseQuery) {
        const topUp: TopUp = typeof args === "number" ? { amountNaira: args } : args;
        const { workspaceId } = topUp;
        const currency = "amountUsd" in topUp ? "USD" : "NGN";
        const amount = "amountUsd" in topUp ? topUp.amountUsd : topUp.amountNaira;
        const pricingProof = await proofForCheckout(_api.extra as ApiRuntime, currency, _api.signal);
        if (!pricingProof) return { error: pricingError };
        const result = await baseQuery({
          url: billingPath(workspaceId) + "/top-up",
          method: "POST",
          data: { currency, pricingProof, [currency === "USD" ? "amountUsd" : "amountNaira"]: amount },
        });
        if (result.error) return { error: result.error };
        const checkout = result.data;
        return isCheckout(checkout, "topup") && !checkout.upgrade && checkout.currency === currency &&
          checkout.amountMinor === amount * 100
          ? { data: checkout }
          : { error: invalidResponse() };
      },
    }),
    getBillingSubscription: build.query<Subscription, SubscriptionQuery>({
      async queryFn(args, _api, _options, baseQuery) {
        const workspaceId = typeof args === "string" ? undefined : args.workspaceId;
        const result = await baseQuery({ url: billingPath(workspaceId) + "/subscription" });
        if (result.error) return { error: result.error };
        const subscription = result.data;
        return isSubscription(subscription) ? { data: subscription } : { error: invalidResponse() };
      },
      keepUnusedDataFor: 0,
    }),
    getBillingPayment: build.query<Payment, string>({
      async queryFn(reference, _api, _options, baseQuery) {
        if (!isBillingReference(reference)) return { error: invalidResponse() };
        const result = await baseQuery({ url: `/v1/billing/payments/${reference}` });
        if (result.error) return { error: result.error };
        const payment = result.data;
        return isPayment(payment, reference) ? { data: payment } : { error: invalidResponse() };
      },
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useStartCheckoutMutation,
  useStartCreditTopUpMutation,
  useGetBillingSubscriptionQuery,
  useGetBillingPaymentQuery,
} = billingApi;
