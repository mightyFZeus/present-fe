import { workspaceId as validWorkspaceId } from "@/features/workspace/workspaceScope";
import { invalidResponse, isRecord, uuid } from "@/lib/api/responseHelpers";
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
    /^prezntly-(?:topup-)?[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/.test(value);
}

export interface BillingUpgradeQuote {
  fromPlan: PaidPlan;
  plan: PaidPlan;
  amountKobo: number;
  addedCredits: number;
  periodEnd: string;
}

interface Checkout {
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

export function isCheckout(value: unknown): value is Checkout {
  if (!isRecord(value) || !isBillingReference(value.reference) ||
      typeof value.authorizationUrl !== "string" ||
      (value.upgrade !== undefined && !isUpgradeQuote(value.upgrade))) return false;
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
  const { fromPlan, plan, amountKobo, addedCredits, periodEnd } = value;
  return isPaidPlan(fromPlan) && isPaidPlan(plan) && isHigherPaidPlan(fromPlan, plan) &&
    typeof amountKobo === "number" && Number.isSafeInteger(amountKobo) && amountKobo > 0 &&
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

export const billingApi = api.injectEndpoints({
  endpoints: (build) => ({
    startCheckout: build.mutation<Checkout, PaidPlan | { plan: PaidPlan; workspaceId: string }>({
      async queryFn(args, _api, _options, baseQuery) {
        const { plan, workspaceId } = typeof args === "string" ? { plan: args, workspaceId: undefined } : args;
        const result = await baseQuery({
          url: billingPath(workspaceId) + "/checkout",
          method: "POST",
          data: { plan },
        });
        if (result.error) return { error: result.error };
        const checkout = result.data;
        return isCheckout(checkout) ? { data: checkout } : { error: invalidResponse() };
      },
    }),
    startCreditTopUp: build.mutation<Checkout, number | { amountNaira: number; workspaceId: string }>({
      async queryFn(args, _api, _options, baseQuery) {
        const { amountNaira, workspaceId } = typeof args === "number" ? { amountNaira: args, workspaceId: undefined } : args;
        const result = await baseQuery({
          url: billingPath(workspaceId) + "/top-up",
          method: "POST",
          data: { amountNaira },
        });
        if (result.error) return { error: result.error };
        const checkout = result.data;
        return isCheckout(checkout) && !checkout.upgrade &&
          checkout.reference.startsWith("prezntly-topup-")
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
