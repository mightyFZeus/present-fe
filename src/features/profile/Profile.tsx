"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { skipToken } from "@reduxjs/toolkit/query";

import { useAppSelector } from "@/store/hooks";
import { CreditUsageChart } from "@/features/credits/CreditUsageChart";
import { useCreditBalanceNotice } from "@/features/credits/useCreditNotices";
import { useGetBillingSubscriptionQuery } from "@/features/billing/billingApi";
import { WorkspaceHeader } from "@/features/workspace/WorkspaceHeader";
import { useGetProfileQuery } from "./profileApi";
import "@/features/workspace/workspace.css";

const joinDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const credits = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function formatCredits(value: number) {
  return value > 0 && value < 0.01 ? `< ${credits.format(0.01)}` : credits.format(value);
}

export function Profile() {
  const user = useAppSelector((state) => state.auth.user);
  const { currentData, isFetching, isError, refetch } = useGetProfileQuery(user?.id ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const billing = useGetBillingSubscriptionQuery(user?.id ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const subscription = billing.currentData;
  const paidBalance = subscription?.status === "active" ? subscription.remainingCredits : undefined;
  const balance = paidBalance ?? currentData?.remainingCredits ?? null;
  const billingUnavailable = billing.error && "status" in billing.error && billing.error.status === 404;
  const validBilling = !billing.isFetching && (billing.isSuccess || billingUnavailable);
  useCreditBalanceNotice(validBilling && (paidBalance !== undefined || (!isFetching && !isError)) ?
    balance : undefined);

  const refreshing = isFetching || billing.isFetching;

  return <div className="present-library account-profile">
    <a className="skip-link" href="#profile-title">Skip to profile</a>
    <WorkspaceHeader presenter />
    <main className="profile-main" aria-labelledby="profile-title">
      <h1 id="profile-title">Profile</h1>
      <p><Link href="/billing">Manage billing</Link></p>
      {isError ? <div className="profile-unavailable">
        <p role="alert">We could not load your profile.</p>
        <button className="button secondary" onClick={() => void refetch()}>Try again</button>
      </div> : !currentData ? <p className="profile-loading" role="status">Loading your profile…</p> :
        <div className="profile-grid">
          <section className="profile-details" aria-labelledby="profile-details-title">
            <h2 id="profile-details-title">Account details</h2>
            <dl>
              <div>
                <dt>Name</dt>
                <dd>{[currentData.firstName, currentData.lastName].filter(Boolean).join(" ") || "Unavailable"}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{currentData.email ?? "Unavailable"}</dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd><time dateTime={currentData.createdAt}>{joinDate.format(new Date(currentData.createdAt))}</time></dd>
              </div>
            </dl>
          </section>
          <section className="profile-balance" aria-labelledby="profile-balance-title">
            <div className="profile-balance-heading">
              <h2 id="profile-balance-title">Credits remaining</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Refresh credit balance"
                title="Refresh credit balance"
                disabled={refreshing}
                onClick={() => {
                  void refetch();
                  void billing.refetch();
                }}
              ><RefreshCw size={16} aria-hidden="true" /></button>
            </div>
            <div aria-live="polite" aria-busy={refreshing}>
              {balance === null ?
                <p className="profile-credit-note">Credit tracking is unavailable for this account.</p> :
                <p className="profile-credit-number">{formatCredits(balance)}</p>}
            </div>
          </section>
        </div>}
      {user && <CreditUsageChart key={user.id} owner={user.id} />}
    </main>
  </div>;
}
