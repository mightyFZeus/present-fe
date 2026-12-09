import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import { LandingHeader } from "@/features/landing/LandingHeader";
import { LandingFooter } from "@/features/landing/LandingFooter";
import { landingSans } from "@/features/landing/landingFont";
import "@/features/landing/landing.css";
import "./pricing.css";

export const pricingPlans = [
  {
    name: "Free",
    price: 0,
    credits: 180,
    pages: 30,
    liveMinutes: 30,
    description: "For trying your first deck.",
    featured: false,
  },
  {
    name: "Starter",
    price: 7000,
    credits: 1000,
    pages: 100,
    liveMinutes: 180,
    description: "For a regular presenting schedule.",
    featured: false,
  },
  {
    name: "Pro",
    price: 15000,
    credits: 2400,
    pages: 300,
    liveMinutes: 420,
    description: "For frequent presentations. Invite up to 2 members to present decks you assign.",
    featured: true,
  },
  {
    name: "Business",
    price: 30000,
    credits: 5200,
    pages: 700,
    liveMinutes: 900,
    description: "For teams with more decks to prepare. Invite up to 5 members to present decks you assign.",
    featured: false,
  },
] as const;

const customPlan = {
  name: "Custom",
  price: "By quote",
  credits: "Agreed allowance",
  description: "Set a member limit and credit allowance that fit your team.",
};

const sharedFeatures = [
  "PDF and PowerPoint uploads",
  "Voice following and slide commands",
  "Hold, resume, and manual controls",
  "Focused presentation view",
];

const faqs = [
  [
    "Do I have to split my credits like the examples?",
    "Use your monthly credits for any mix of deck preparation and live time. The examples show one way to spend each allowance.",
  ],
  [
    "Can I reuse a deck I have already prepared?",
    "Yes. Reopening a saved deck uses no preparation credits. Each new live session uses credits based on its live time.",
  ],
  [
    "Can I subscribe to a paid plan now?",
    "Yes. Choose a paid plan and pay by bank transfer through Paystack. Pay again for each billing cycle.",
  ],
];

const planNumber = new Intl.NumberFormat("en-NG");

function formatPrice(price: number) {
  return `₦${planNumber.format(price)}`;
}

function exampleUse(pages: number, liveMinutes: number) {
  const live = liveMinutes % 60 === 0
    ? `${liveMinutes / 60} live hours`
    : `${liveMinutes} live minutes`;
  return `${planNumber.format(pages)} pages + ${live}`;
}

export function PricingPage() {
  return <div className={`present-landing pricing-page ${landingSans.variable}`}>
    <a className="landing-skip-link" href="#pricing-content">Skip to pricing</a>
    <LandingHeader />
    <main id="pricing-content" tabIndex={-1}>
      <section className="landing-shell pricing-intro" aria-labelledby="pricing-title">
        <p className="pricing-kicker">Monthly pricing</p>
        <h1 id="pricing-title">Plans for your<br /><em>next presentation.</em></h1>
        <div className="pricing-intro-bottom">
          <p>Use one monthly credit balance to prepare decks and present live.</p>
          <span className="pricing-billing">Monthly prices in NGN</span>
        </div>
      </section>

      <section className="landing-shell pricing-plans-section" aria-label="Monthly plans">
        <div className="pricing-plans">
          {pricingPlans.map((plan) => (
            <article
              key={plan.name}
              className={`pricing-plan${plan.featured ? " is-featured" : ""}`}
              aria-labelledby={`plan-${plan.name}`}
            >
              <h2 id={`plan-${plan.name}`}>{plan.name}</h2>
              <p className="pricing-description">{plan.description}</p>
              <p className="pricing-price">{formatPrice(plan.price)}<span>/ month</span></p>
              <div className="pricing-allowances">
                <p><strong>{planNumber.format(plan.credits)}</strong> credits / month</p>
                <p className="pricing-plan-example">
                  <span>Example use</span> {exampleUse(plan.pages, plan.liveMinutes)}
                </p>
              </div>
              {plan.price === 0 ? (
                <Link href="/login" className="pricing-plan-action">
                  Start free <ArrowRight size={18} aria-hidden="true" />
                </Link>
              ) : (
                <Link href={`/billing?plan=${plan.name.toLowerCase()}`} className="pricing-plan-action">
                  Choose {plan.name} <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )}
            </article>
          ))}
        </div>
        <article className="pricing-custom" aria-labelledby="plan-custom">
          <div>
            <h2 id="plan-custom">{customPlan.name}</h2>
            <p>{customPlan.description}</p>
          </div>
          <p className="pricing-custom-offer">
            <strong>{customPlan.price}</strong>
            <span>{customPlan.credits}</span>
          </p>
        </article>
        <p className="pricing-launch-note">
          Unused subscription credits expire at the end of each billing cycle. The current trial uses separate credit rates.
        </p>
      </section>

      <section className="landing-shell pricing-comparison" aria-labelledby="comparison-title">
        <h2 id="comparison-title">Compare plans</h2>
        <div className="pricing-table-scroll" role="region" aria-label="Plan comparison" tabIndex={0}>
          <table>
            <caption className="pricing-sr-only">Prezntly plan prices, credits, and included tools</caption>
            <thead>
              <tr>
                <th scope="col">What is included</th>
                {pricingPlans.map((plan) => <th scope="col" key={plan.name}>{plan.name}</th>)}
                <th scope="col">{customPlan.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Monthly price</th>
                {pricingPlans.map((plan) => <td key={plan.name}>{formatPrice(plan.price)}</td>)}
                <td>{customPlan.price}</td>
              </tr>
              <tr>
                <th scope="row">Monthly credits</th>
                {pricingPlans.map((plan) => <td key={plan.name}>{planNumber.format(plan.credits)}</td>)}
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
                {[...pricingPlans, customPlan].map((plan) => <td key={plan.name}>
                  <Check size={18} aria-hidden="true" />
                  <span className="pricing-sr-only">Included</span>
                </td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="landing-shell landing-faq-section" aria-labelledby="pricing-faq-title">
        <div><h2 id="pricing-faq-title">Pricing questions</h2></div>
        <div className="landing-faq-list">
          {faqs.map(([question, answer]) => <details key={question}>
            <summary>{question}<Plus size={18} aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>
    </main>
    <LandingFooter />
  </div>;
}
