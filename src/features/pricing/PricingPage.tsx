import Link from "next/link";
import { AudioLines, Check, Files } from "lucide-react";
import { LandingFaq } from "@/features/landing/LandingFaq";
import { PublicPage } from "@/features/landing/GuidePage";
import { PublicIntro } from "@/features/landing/PublicIntro";
import "./pricing.css";

import { Contact } from "@/features/landing/Contact";
import { creditsPerLiveMinute, pricingPlans } from "./plans";
export { pricingPlans } from "./plans";

const customPlan = {
  name: "Custom",
  audience: "Larger organizations",
  featured: false,
  price: "By quote",
  credits: "Agreed allowance",
  description: "Set a member limit and credit allowance that fit your team.",
} as const;

const sharedFeatures = [
  "Up to 30 MB and 50 pages per file",
  "Voice following",
  "Slide commands",
  "Hold, resume, and manual controls",
  "Focused presentation view",
];

const faqs = [
  [
    "Do I have to split my credits like the examples?",
    "No. Each prepared page costs 1 credit. Each minute of audio sent for transcription costs 5 credits on paid plans. You can split your credits between pages and live time in any proportion.",
  ],
  [
    "Can I reuse a deck I have already prepared?",
    "Yes. Reopening a saved deck uses no preparation credits. Each new live session uses credits based on its live time.",
  ],
  [
    "Can I subscribe to a paid plan now?",
    "Yes. Choose a paid plan and pay by bank transfer through Paystack. Pay again for each billing cycle.",
  ],
  [
    "Can I buy more credits without changing plans?",
    "Yes. In your profile, select Add credits. The minimum is ₦1,000 for 100 credits. We use your plan credits first. Extra credits expire 12 months after you buy them.",
  ],
  [
    "Can I change plans during a billing cycle?",
    "You can upgrade during an active cycle. Review the price and extra credits before you pay. To move to a lower plan, wait until the cycle ends.",
  ],
].map(([title, answer]) => ({ title, answer }));

const planNumber = new Intl.NumberFormat("en-NG");

function formatPrice(price: number) {
  return `₦${planNumber.format(price)}`;
}

const plans = [...pricingPlans, customPlan];
type Plan = (typeof plans)[number];

function liveTime(credits: number) {
  const minutes = Math.floor(credits / creditsPerLiveMinute);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} ${hours === 1 ? "hour" : "hours"}`, rest && `${rest} min`]
    .filter(Boolean).join(" ");
}

function allowance(plan: Plan) {
  if (plan.name === "Custom") return plan.credits;
  if (plan.name === "Free") return "No monthly fee";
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

function PlanCard({ plan }: { plan: Plan }) {
  return <article className="pricing-plan" data-plan={plan.name} aria-labelledby={`plan-${plan.name}`}>
    <div className="plan-heading">
      <h2 id={`plan-${plan.name}`} className="plan-tag">{plan.name}</h2>
      {plan.featured && <span className="plan-pick">Team pick</span>}
    </div>
    <p className="plan-audience">{plan.audience}</p>
    <div className="plan-figures">
      <p className="pricing-price">{plan.name === "Custom" ? plan.price : formatPrice(plan.price)}</p>
      <p>{plan.name === "Custom" ? "Based on your needs" : plan.price ? "Per month" : "No payment required"}</p>
    </div>
    <div className="plan-allowance">
      {plan.name === "Free" ? <strong><Link href="/#off-script">Try the voice demo</Link></strong>
        : plan.name === "Custom" ? <strong>Flexible live time</strong>
        : <strong>{liveTime(plan.credits - plan.pages)} live + {plan.pages} pages</strong>}
      <p>{allowance(plan)}</p>
      <p>{plan.description}</p>
    </div>
    <PlanLink plan={plan} />
  </article>;
}

export function PricingPage() {
  return <PublicPage page="pricing">
    <PublicIntro page="pricing" title={<>The right plan for<br /><em>every presentation.</em></>}>
      <p>Split your monthly credits between preparing slides and presenting live.</p>
      <div className="pricing-rates">
        <span><Files size={17} aria-hidden="true" />1 credit per page</span>
        <span><AudioLines size={18} aria-hidden="true" />{creditsPerLiveMinute} credits per live minute</span>
      </div>
    </PublicIntro>

    <div className="landing-paper">
      <section className="landing-shell pricing-plans-section" aria-label="Presentation plans">
        <div className="pricing-plans">
          {plans.map((plan) => <PlanCard key={plan.name} plan={plan} />)}
        </div>
        <div className="plan-shared">
          <h3>Presentation tools</h3>
          <ul>{sharedFeatures.map((feature) => <li key={feature}>
            <Check size={16} aria-hidden="true" />{feature}
          </li>)}</ul>
        </div>
        <p className="pricing-launch-note">
          Examples can span several files. You only pay to prepare a deck once.
          Unused plan credits expire at the end of each month of service. Trial credit rates can differ.
        </p>
      </section>
    </div>
    <section className="landing-shell pricing-comparison" aria-labelledby="comparison-title">
      <h2 id="comparison-title" tabIndex={-1}>The details,<br /><em>side by side</em>.</h2>
      <p>If your slides are ready, you can spend all your credits on live time.</p>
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
                  {plan.name === "Custom" ? plan.price : formatPrice(plan.price)}
                </span>
                <PlanLink plan={plan} compact />
              </th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Monthly credits</th>
              {pricingPlans.map((plan) => <td key={plan.name}>
                {plan.credits === null ? "See your balance" : planNumber.format(plan.credits)}
              </td>)}
              <td>{customPlan.credits}</td>
            </tr>
            <tr>
              <th scope="row">Live time with prepared slides</th>
              {pricingPlans.map((plan) => <td key={plan.name}>
                {plan.credits === null ? "Depends on balance" : liveTime(plan.credits)}
              </td>)}
              <td>By agreement</td>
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
    <LandingFaq items={faqs} heading="Pricing" />
  </PublicPage>;
}
