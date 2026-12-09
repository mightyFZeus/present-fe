"use client";

import { BrandMark } from "@/components/BrandMark";

import { skipToken } from "@reduxjs/toolkit/query";
import Link from "next/link";
import { ArrowLeft, LogOut, UserRound } from "lucide-react";
import { BackendStatus } from "@/components/BackendStatus";
import { googleIdentity } from "@/features/auth/googleIdentity";
import { logout } from "@/features/auth/authThunks";
import { currentPlanName, useGetBillingSubscriptionQuery } from "@/features/billing/billingApi";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { workspaceHref, workspaceProfileHref } from "./workspaceScope";
import "../profile/profile.css";

export function WorkspaceHeader({ presenter = false, scope = "", hidePlan = false }: {
  presenter?: boolean;
  scope?: string;
  hidePlan?: boolean;
}) {
  const store = useAppStore();
  const user = useAppSelector((state) => state.auth.user);
  const showPlan = !presenter && !hidePlan && user && (!scope || scope === user.id);
  const subscription = useGetBillingSubscriptionQuery(showPlan ? user.id : skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const planName = currentPlanName(subscription.isError ? undefined : subscription.currentData);

  return <header className="workspace-header">
    <Link href="/" className="brand" aria-label="Prezntly home">
      <BrandMark />
      <span>Prezntly</span>
    </Link>
    {presenter ? <Link href={workspaceHref(scope)} className="workspace-back" aria-label="Back to workspace" prefetch={false}>
      <ArrowLeft size={16} aria-hidden="true" />Back to workspace
    </Link> : <span className="workspace-context">Workspace</span>}
    <div className="header-meta">
      <BackendStatus />
      <div className="account-area">{user ? <>
        <Link href={workspaceProfileHref(scope)} className="account-name account-profile-link" aria-label="Profile" prefetch={false}>
          <UserRound size={16} aria-hidden="true" />
          <span className="account-name-text">{[user.firstName, user.lastName].filter(Boolean).join(" ") || "Signed in"}</span>
        </Link>
        {planName && <Link href="/billing" className="workspace-account-plan" prefetch={false}>
          {planName} plan
        </Link>}
        <button className="icon-button" aria-label="Sign out" onClick={() => {
          googleIdentity.disableAutoSelect();
          store.dispatch(logout());
        }}><LogOut size={17} aria-hidden="true" /></button>
      </> : <span className="signed-out-label">Presenter workspace</span>}</div>
    </div>
  </header>;
}
