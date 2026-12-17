"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { skipToken } from "@reduxjs/toolkit/query";

import { currentPlanName, useGetBillingSubscriptionQuery } from "@/features/billing/billingApi";
import { useAppSelector } from "@/store/hooks";
import { CreditUsageChart } from "@/features/credits/CreditUsageChart";
import { formatCredits } from "@/features/credits/formatCredits";
import { useCreditBalanceNotice } from "@/features/credits/useCreditNotices";
import { WorkspaceHeader } from "@/features/workspace/WorkspaceHeader";
import { memberWorkspaceScope, useMemberCreditsQuery } from "@/features/workspace/workspacesApi";
import { useGetProfileQuery } from "./profileApi";
import "@/features/workspace/workspace.css";

const joinDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
export function Profile({ scope = "" }: { scope?: string } = {}) {
  const user = useAppSelector((state) => state.auth.user);
  const { currentData, isFetching, isError, refetch } = useGetProfileQuery(user?.id ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const credits = useMemberCreditsQuery(user?.id ?? skipToken, { refetchOnMountOrArgChange: true });
  const memberCredits = credits.isError ? undefined : credits.currentData;
  const activeScope = memberWorkspaceScope(scope, memberCredits);
  const shared = memberCredits?.workspaceOnly || (!!activeScope && activeScope !== user?.id);
  const personal = !shared && memberCredits?.workspaceOnly === false;
  const subscription = useGetBillingSubscriptionQuery(personal && user ? user.id : skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const planName = currentPlanName(subscription.isError ? undefined : subscription.currentData);
  const sharedBalance = memberCredits?.balances.find((entry) => entry.workspaceId === activeScope);
  const balance = personal ? currentData?.remainingCredits : sharedBalance?.remainingCredits;
  const balanceLoading = shared ? credits.isFetching : isFetching;
  function refreshBalance() {
    return shared || !personal ? credits.refetch() : refetch();
  }
  useCreditBalanceNotice(personal && !isFetching && !isError ? balance : undefined);

  return <div className="present-library account-profile">
    <a className="skip-link" href="#profile-title">Skip to profile</a>
    <WorkspaceHeader presenter scope={activeScope} />
    <main className="profile-main" aria-labelledby="profile-title">
      <div className="profile-heading">
        <h1 id="profile-title">Profile</h1>
        {personal && <Link className="button secondary" href="/billing">Manage billing</Link>}
      </div>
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
              {personal && <div>
                <dt>Plan</dt>
                <dd>{planName ?? (subscription.isLoading ? "Loading…" : "Unavailable")}</dd>
              </div>}
              <div>
                <dt>Member since</dt>
                <dd><time dateTime={currentData.createdAt}>{joinDate.format(new Date(currentData.createdAt))}</time></dd>
              </div>
            </dl>
          </section>
          <section className="profile-balance" aria-labelledby="profile-balance-title">
            <div className="profile-balance-heading">
              <h2 id="profile-balance-title">{shared ? "Workspace credits remaining" : "Credits remaining"}</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Refresh credit balance"
                title="Refresh credit balance"
                disabled={balanceLoading || credits.isLoading}
                onClick={() => void refreshBalance()}
              ><RefreshCw size={16} aria-hidden="true" /></button>
            </div>
            <div className="profile-credit-summary">
              <div aria-live="polite" aria-busy={balanceLoading || credits.isLoading}>
                {credits.isLoading || (shared && credits.isFetching) ?
                  <p className="profile-credit-note">Loading credit balance…</p> :
                  balance != null ? <p className="profile-credit-number">{formatCredits(balance)}</p> :
                  <p className="profile-credit-note">{personal ? "You have no tracked credit balance yet." :
                    "Workspace credit balance is unavailable."}</p>}
                {shared && !activeScope && !!memberCredits?.balances.length &&
                  <p><Link href="/workspace">Choose a workspace</Link></p>}
              </div>
              {personal && <Link className="button primary" href="/billing?topUp=1">Add credits</Link>}
            </div>
          </section>
        </div>}
      {personal && user && <CreditUsageChart key={user.id} owner={user.id} />}
    </main>
  </div>;
}
