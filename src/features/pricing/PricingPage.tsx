import Link from "next/link";
import { Check } from "lucide-react";
import { LandingFaq } from "@/features/landing/LandingFaq";
import { LandingMotion } from "@/features/landing/LandingMotion";
import { LandingHeader } from "@/features/landing/LandingHeader";
import { LandingFooter } from "@/features/landing/LandingFooter";
import { landingSans } from "@/features/landing/landingFont";
import "@/features/landing/landing.css";
import "./pricing.css";

export const pricingPlans = [
  {
    name: "Free",
    audience: "First presentations",
    price: 0,
    credits: 180,
    pages: 30,
    liveMinutes: 30,
    description: "For trying your first deck.",
    featured: false,
  },
  {
    name: "Starter",
    audience: "Regular presenters",
    price: 7000,
    credits: 1000,
    pages: 100,
    liveMinutes: 180,
    description: "For a regular presenting schedule.",
    featured: false,
  },
  {
    name: "Pro",
    audience: "Small teams",
    price: 15000,
    credits: 2400,
    pages: 300,
    liveMinutes: 420,
    description: "For frequent presentations. Invite up to 2 members to present decks you assign.",
    featured: true,
  },
  {
    name: "Business",
    audience: "Growing teams",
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
  audience: "Larger organizations",
  featured: false,
  price: "By quote",
  credits: "Agreed allowance",
  description: "Set a member limit and credit allowance that fit your team.",
} as const;

const sharedFeatures = [
  "Document and slide uploads up to 30 MB",
  "Voice following",
  "Slide commands",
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
  [
    "Can I buy more credits without changing plans?",
    "Yes. Open your profile and choose Add credits. You can buy 100 credits for ₦1,000 or enter a higher amount.",
  ],
  [
    "Can I change plans during a billing cycle?",
    "You can upgrade during an active cycle. Review the price and extra credits before you pay. To move to a lower plan, wait until the cycle ends.",
  ],
].map(([title, answer]) => ({ title, answer }));

const yearlyDiscount = 5;

function yearlyPrice(monthly: number) {
  const fullPrice = monthly * 12;
  const saved = fullPrice * yearlyDiscount / 100;
  return { total: fullPrice - saved, saved };
}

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

const plans = [...pricingPlans, customPlan];
type Plan = (typeof plans)[number];

function PlanLink({ plan, compact = false }: { plan: Plan; compact?: boolean }) {
  const custom = plan.name === "Custom";
  const free = plan.name === "Free";
  const href = custom ? "#comparison-title" : free ? "/login" : `/billing?plan=${plan.name.toLowerCase()}`;
  return <Link
    className="pricing-plan-action"
    data-variant={compact ? "soft" : free ? "outline" : "mint"}
    href={href}
  >{custom ? "Compare plans" : free ? "Start free" : <>
    <span className="monthly-only">Choose {plan.name}</span>
    <span className="yearly-only">Pay {formatPrice(plan.price)}/mo<span className="pricing-sr-only"> for {plan.name}</span></span>
  </>}</Link>;
}

function PlanCard({ plan }: { plan: Plan }) {
  const quoted = plan.name === "Custom";
  const yearly = quoted ? null : yearlyPrice(plan.price);
  return <article className="pricing-plan" data-plan={plan.name} aria-labelledby={`plan-${plan.name}`}>
    <h2 id={`plan-${plan.name}`} className="plan-tag">{plan.name}</h2>
    <p className="plan-audience">{plan.audience}</p>
    <div className="plan-figures">
      <div className="plan-cost">
        <p className="pricing-price">{quoted ? plan.price : formatPrice(plan.price)}</p>
        <p>{quoted ? "Based on your needs" : plan.price ? "Per month" : "No payment required"}</p>
      </div>
      <div className="yearly-only">
        <p className="pricing-price">{yearly ? formatPrice(yearly.total) : customPlan.price}</p>
        <p>{!yearly ? "Based on your needs" : yearly.saved
          ? <>Per year · Save {formatPrice(yearly.saved)}</>
          : "No payment required"}</p>
      </div>
      <div className="plan-example">
        <p>{quoted ? "Your own mix" : exampleUse(plan.pages, plan.liveMinutes)}</p>
        <p>{quoted ? "Based on your needs" : "Example per month"}</p>
      </div>
    </div>
    <PlanLink plan={plan} />
    <ul>
      <li><Check aria-hidden="true" size={16} />{quoted ? plan.credits : `${planNumber.format(plan.credits)} credits per month`}</li>
      {sharedFeatures.map((feature) => <li key={feature}><Check aria-hidden="true" size={16} />{feature}</li>)}
    </ul>
    <p className="pricing-description">{plan.description}</p>
    {plan.featured && <span className="plan-pick">Team pick</span>}
  </article>;
}

export function PricingPage() {
  return <div className={`present-landing pricing-page ${landingSans.variable}`}>
    <a className="landing-skip-link" href="#pricing-content">Skip to pricing</a>
    <LandingMotion />
    <LandingHeader />
    <main id="pricing-content" tabIndex={-1}>
      <section className="landing-shell pricing-intro" aria-labelledby="pricing-title">
        <h1 id="pricing-title">The right plan for<br /><em>every presentation</em>.</h1>
        <p>Choose a plan for the decks you prepare and the time you spend presenting.</p>
        <fieldset className="plan-switch">
          <legend className="pricing-sr-only">Plan details</legend>
          <label>
            <input type="radio" name="detail" className="pricing-sr-only" defaultChecked value="price" />
            Monthly pricing
          </label>
          <label>
            <input type="radio" name="detail" className="pricing-sr-only" value="year" />
            Yearly <span className="plan-saving">{yearlyDiscount}% off</span>
          </label>
          <label>
            <input type="radio" name="detail" className="pricing-sr-only" value="usage" />
            Example usage
          </label>
        </fieldset>
        <p className="yearly-only annual-note">Yearly prices include the {yearlyDiscount}% discount. Checkout is currently monthly only.</p>
      </section>

      <section className="landing-shell pricing-plans-section" aria-label="Presentation plans">
        <div className="pricing-plans">
          {plans.map((plan) => <PlanCard key={plan.name} plan={plan} />)}
        </div>
        <p className="pricing-launch-note">
          Unused subscription credits expire at the end of each billing cycle. The current trial uses separate credit rates.
        </p>
      </section>

      <section className="landing-shell pricing-comparison" aria-labelledby="comparison-title">
        <h2 id="comparison-title" tabIndex={-1}>The details,<br /><em>side by side</em>.</h2>
        <p>Compare prices, monthly credits and workspace size.</p>
        <span className="comparison-hint">Scroll sideways to see all five plans.</span>
        <div className="pricing-table-scroll" role="region" aria-label="Plan comparison" tabIndex={0}>
          <table>
            <caption className="pricing-sr-only">Prezntly plan prices, credits, and included tools</caption>
            <thead>
              <tr>
                <th scope="col">What’s included</th>
                {plans.map((plan) => <th scope="col" key={plan.name} data-plan={plan.name}>
                  <span className="plan-tag">{plan.name}</span>
                  <span className="pricing-price">
                    {plan.name === "Custom" ? plan.price : <>
                      <span className="monthly-only">{formatPrice(plan.price)}</span>
                      <span className="yearly-only">{formatPrice(yearlyPrice(plan.price).total)}</span>
                    </>}
                  </span>
                  {plan.name !== "Custom" ? <PlanLink plan={plan} compact /> : <span>Tailored to your team</span>}
                </th>)}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Monthly price</th>
                {pricingPlans.map((plan) => <td key={plan.name}>{formatPrice(plan.price)}</td>)}
                <td>{customPlan.price}</td>
              </tr>
              <tr>
                <th scope="row">Yearly price ({yearlyDiscount}% off)</th>
                {pricingPlans.map((plan) => <td key={plan.name}>{formatPrice(yearlyPrice(plan.price).total)}</td>)}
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
                {plans.map((plan) => <td key={plan.name}>
                  <Check size={19} aria-hidden="true" />
                  <span className="pricing-sr-only">Included</span>
                </td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <LandingFaq items={faqs} heading="Pricing" />
    </main>
    <LandingFooter />
  </div>;
}
