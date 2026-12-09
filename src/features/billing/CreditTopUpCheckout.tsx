"use client";

import { useState, type FormEvent } from "react";
import { useStartCreditTopUpMutation } from "./billingApi";

const minimumNaira = 1_000;
const nairaPerCredit = 10;
const amount = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 1 });

export function CreditTopUpCheckout({ workspaceId = "" }: { workspaceId?: string } = {}) {
  const [input, setInput] = useState(String(minimumNaira));
  const [startTopUp, checkout] = useStartCreditTopUpMutation();
  const naira = Number(input);
  const validAmount = Number.isSafeInteger(naira) && naira >= minimumNaira;

  async function openCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validAmount || checkout.isLoading) return;
    const payment = await startTopUp(workspaceId ? { amountNaira: naira, workspaceId } : naira);
    if ("data" in payment && payment.data) {
      window.location.assign(payment.data.authorizationUrl);
    }
  }

  return <form className="billing-top-up" onSubmit={(event) => void openCheckout(event)}>
    <label htmlFor="credit-top-up-amount">Amount (₦)</label>
    <input
      id="credit-top-up-amount"
      type="number"
      min={minimumNaira}
      step={1}
      required
      value={input}
      onChange={(event) => setInput(event.target.value)}
      aria-describedby="credit-top-up-rate"
    />
    <p id="credit-top-up-rate">₦10 per credit. Minimum top-up ₦1,000. Credits expire after 12 months.</p>
    {validAmount && <p aria-live="polite">{amount.format(naira / nairaPerCredit)} credits</p>}
    <button className="pricing-plan-action" disabled={!validAmount || checkout.isLoading}>
      {checkout.isLoading ? "Opening Paystack…" : "Continue to Paystack"}
    </button>
    {checkout.isError && <p role="alert">
      {checkout.error && "message" in checkout.error ? checkout.error.message : "Checkout is unavailable."}
    </p>}
  </form>;
}
