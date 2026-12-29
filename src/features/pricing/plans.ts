export type Currency = "NGN" | "USD";

export const welcomeCredits = 75;

export const pricingPlans = [
  {
    name: "Free",
    audience: "New presenters",
    price: 0,
    usd: 0,
    credits: welcomeCredits,
    description: "Practice a talk with your own slides.",
    featured: false,
  },
  {
    name: "Starter",
    audience: "Regular presenters",
    price: 7000,
    usd: 7,
    credits: 1000,
    description: "Rehearse and present from your personal workspace.",
    featured: false,
  },
  {
    name: "Pro",
    audience: "Small teams",
    price: 15000,
    usd: 12,
    credits: 2400,
    description: "Invite up to 2 members to present decks you assign.",
    featured: true,
  },
  {
    name: "Business",
    audience: "Growing teams",
    price: 30000,
    usd: 25,
    credits: 5200,
    description: "Invite up to 5 members to present decks you assign.",
    featured: false,
  },
] as const;

export function planAmount(plan: (typeof pricingPlans)[number], currency: Currency) {
  return currency === "USD" ? plan.usd : plan.price;
}

const whole = new Intl.NumberFormat("en-NG");
const fractional = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatAmount(amount: number, currency: Currency) {
  const numbers = Number.isInteger(amount) ? whole : fractional;
  return (currency === "USD" ? "$" : "₦") + numbers.format(amount);
}
