import Link from "next/link";
import { Check } from "lucide-react";
import { LandingFaq } from "@/features/landing/LandingFaq";
import { PublicPage } from "@/features/landing/GuidePage";
import { PublicIntro } from "@/features/landing/PublicIntro";
import "./pricing.css";

import { Contact } from "@/features/landing/Contact";
import { formatAmount, planAmount, pricingPlans, type Currency } from "./plans";
export { pricingPlans } from "./plans";

const customPlan = {
  name: "Custom",
  audience: "Larger organizations",
  featured: false,
  price: "By quote",
  credits: "Flexible allowance",
  description: "Choose how many presenters and credits your organization needs.",
} as const;

const sharedFeatures = [
  "Up to 30 MB and 50 pages per file",
  "Automatic slide changes",
  "Voice commands",
  "Pause, resume and change slides by hand",
  "Focused presentation view",
];

const faqs = (currency: Currency) => [
  [
    "Can I present the same deck again?",
    "Yes. Open the saved deck in your workspace for free. You’ll use credits again when Klydie follows your voice.",
  ],
  [
    "How do I pay for a plan?",
    currency === "USD"
      ? "Choose a plan and pay by card. To renew, make a new payment each month."
      : "Choose a plan and pay by bank transfer. To renew, make a new payment each month.",
  ],
  [
    "Can I add credits without changing plans?",
    `Yes. Open your profile and select Add credits. Top-ups start at ${currency === "USD" ? "$3" : "₦1,000"} and last 12 months.`,
  ],
  [
    "When can I change plans?",
    "You can upgrade while your plan is active. Review the price and extra credits before paying. To switch to a lower plan, wait until your current billing period ends.",
  ],
].map(([title, answer]) => ({ title, answer }));

const planNumber = new Intl.NumberFormat("en-NG");

function formatPrice(plan: Plan, currency: Currency) {
  return plan.name === "Custom" ? plan.price : formatAmount(planAmount(plan, currency), currency);
}

const plans = [...pricingPlans, customPlan];
type Plan = (typeof plans)[number];

function allowance(plan: Plan) {
  if (plan.name === "Custom") return plan.credits;
  if (plan.name === "Free") return `${plan.credits} welcome credits`;
  return `${planNumber.format(plan.credits)} credits per month`;
}

function PlanLink({ plan, compact = false }: { plan: Plan; compact?: boolean }) {
  const className = "pricing-plan-action";
  const variant = compact ? "soft" : plan.featured ? "mint" : "outline";
  if (plan.name === "Custom") {
    return <Contact purpose="sales" className={className} data-variant={variant}>Contact sales</Contact>;
  }
  const free = plan.name === "Free";
  return <Link className={className} data-variant={variant}
    href={free ? "/login" : `/billing?plan=${plan.name.toLowerCase()}`}>
    {free ? "Start free" : `Choose ${plan.name}`}
  </Link>;
}

function PlanCard({ plan, currency }: { plan: Plan; currency: Currency }) {
  return <article className="pricing-plan" data-plan={plan.name} aria-labelledby={`plan-${plan.name}`}>
    <div className="plan-heading">
      <h2 id={`plan-${plan.name}`} className="plan-tag">{plan.name}</h2>
      {plan.featured && <span className="plan-pick">Team pick</span>}
    </div>
    <p className="plan-audience">{plan.audience}</p>
    <div className="plan-figures">
      <p className="pricing-price">{formatPrice(plan, currency)}</p>
      <p>{plan.name === "Custom" ? "Based on your needs" : plan.price ? "Per month" : "No payment required"}</p>
    </div>
    <div className="plan-allowance">
      <strong>{allowance(plan)}</strong>
      <p>{plan.description}</p>
      {plan.name === "Free" && <p><Link href="/#off-script">Try the voice demo</Link></p>}
    </div>
    <PlanLink plan={plan} />
  </article>;
}

export function PricingPage({ currency = "NGN" }: { currency?: Currency }) {
  return <PublicPage page="pricing">
    <PublicIntro page="pricing" title={<>Present on your own<br /><em>or with a team.</em></>}>
      <p>Start free with your own slides. Choose a monthly plan when you need more credits or want to invite other presenters.</p>
    </PublicIntro>

    <div className="landing-paper">
      <section className="landing-shell pricing-plans-section" aria-label="Presentation plans">
        <div className="pricing-plans">
          {plans.map((plan) => <PlanCard key={plan.name} plan={plan} currency={currency} />)}
        </div>
        <div className="plan-shared">
          <h3>Included in every plan</h3>
          <ul>{sharedFeatures.map((feature) => <li key={feature}>
            <Check size={16} aria-hidden="true" />{feature}
          </li>)}</ul>
        </div>
      </section>
    </div>
    <section className="landing-shell pricing-comparison" aria-labelledby="comparison-title">
      <h2 id="comparison-title" tabIndex={-1}>Compare <em>plans.</em></h2>
      <p>Use your credits to prepare new slides and present live. Reopen saved decks for free.</p>
      <span className="comparison-hint">Scroll sideways to see all five plans.</span>
      <div className="pricing-table-scroll" role="region" aria-label="Plan comparison" tabIndex={0}>
        <table>
          <caption className="pricing-sr-only">Klydie plan prices, credits, and included tools</caption>
          <thead>
            <tr>
              <th scope="col">What’s included</th>
              {plans.map((plan) => <th scope="col" key={plan.name} data-plan={plan.name}>
                <span className="plan-tag">{plan.name}</span>
                <span className="pricing-price">
                  {formatPrice(plan, currency)}
                </span>
                <PlanLink plan={plan} compact />
              </th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Included credits</th>
              {pricingPlans.map((plan) => <td key={plan.name}>
                {allowance(plan)}
              </td>)}
              <td>{customPlan.credits}</td>
            </tr>
            <tr>
              <th scope="row">Invited workspace members</th>
              <td>Personal workspace</td>
              <td>Personal workspace</td>
              <td>Up to 2</td>
              <td>Up to 5</td>
              <td>Agreed limit</td>
            </tr>
            {sharedFeatures.map((feature) => <tr key={feature}>
              <th scope="row">{feature}</th>
              {plans.map((plan) => <td key={plan.name}>
                <Check size={16} aria-hidden="true" />
                <span className="pricing-sr-only">Included</span>
              </td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
    <LandingFaq items={faqs(currency)} heading="Pricing" />
  </PublicPage>;
}
