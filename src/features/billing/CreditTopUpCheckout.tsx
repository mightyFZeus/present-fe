"use client";

import { useState, type FormEvent } from "react";
import { checkoutErrorMessage, useStartCreditTopUpMutation } from "./billingApi";
import { formatAmount, type Currency } from "@/features/pricing/plans";

const amount = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 1 });

export function CreditTopUpCheckout({ workspaceId = "", currency = "NGN" }: {
  workspaceId?: string;
  currency?: Currency;
} = {}) {
  const usd = currency === "USD";
  const minimum = usd ? 3 : 1_000;
  const [input, setInput] = useState(String(minimum));
  const [startTopUp, checkout] = useStartCreditTopUpMutation();
  const value = Number(input);
  const validAmount = Number.isSafeInteger(value * 100) && Number.isInteger(value) && value >= minimum;
  const credits = usd ? value * 100 : value / 10;

  async function openCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validAmount || checkout.isLoading) return;
    const payment = await startTopUp(usd ? { workspaceId, amountUsd: value } : { workspaceId, amountNaira: value });
    if ("data" in payment && payment.data) {
      window.location.assign(payment.data.authorizationUrl);
    }
  }

  return <form className="billing-top-up" onSubmit={(event) => void openCheckout(event)}>
    <label htmlFor="credit-top-up-amount">Amount ({usd ? "$" : "₦"})</label>
    <input
      id="credit-top-up-amount"
      type="number"
      min={minimum}
      step={1}
      required
      value={input}
      onChange={(event) => setInput(event.target.value)}
      aria-describedby="credit-top-up-rate"
    />
    <p id="credit-top-up-rate">Enter at least {formatAmount(minimum, currency)}. Extra credits expire after 12 months.</p>
    {validAmount && <p aria-live="polite">{amount.format(credits)} credits</p>}
    <button className="pricing-plan-action" disabled={!validAmount || checkout.isLoading}>
      {checkout.isLoading ? "Opening checkout…" : "Continue to payment"}
    </button>
    {checkout.isError && <p role="alert">
      {checkoutErrorMessage(checkout.error)}
    </p>}
  </form>;
}
