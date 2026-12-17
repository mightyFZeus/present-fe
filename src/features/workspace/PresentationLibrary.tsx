"use client";

import { skipToken } from "@reduxjs/toolkit/query";
import { useEffect, useMemo } from "react";
import { formatCredits } from "@/features/credits/formatCredits";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { WorkspaceController } from "./WorkspaceController";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { workspaceHref } from "./workspaceScope";
import { SavedPresentations } from "./SavedPresentations";
import { SharedWorkspacePanel, WorkspaceSwitcher } from "./SharedWorkspacePanel";
import { managesWorkspace, memberWorkspaceScope, useMemberCreditsQuery,
  useWorkspaceTeamQuery, useWorkspacesQuery } from "./workspacesApi";
import "./workspace.css";

export function PresentationLibrary({ scope = "" }: { scope?: string } = {}) {
  const store = useAppStore();
  const user = useAppSelector((state) => state.auth.user);
  const query = useWorkspacesQuery(undefined, { skip: !user, refetchOnMountOrArgChange: true });
  const credits = useMemberCreditsQuery(user?.id ?? skipToken, { refetchOnMountOrArgChange: true });
  const memberCredits = credits.isError ? undefined : credits.currentData;
  const activeScope = memberWorkspaceScope(scope, memberCredits);
  const showPersonal = memberCredits?.workspaceOnly === false;
  const personal = !activeScope && showPersonal;
  const options = query.currentData?.workspaces ?? [];
  const selected = activeScope ? options.find((option) => option.id === activeScope) : undefined;
  const balance = memberCredits?.balances.find((entry) => entry.workspaceId === activeScope)?.remainingCredits;
  const owned = query.currentData?.owned;
  const teamQuery = useWorkspaceTeamQuery(
    selected && selected.role !== "owner" ? selected.id : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const team = selected?.role === "owner" ? owned : teamQuery.currentData;
  const teamRole = team?.role ?? selected?.role;
  const manage = managesWorkspace(teamRole);
  const activeMembers = team?.members.slice(0, team.seatLimit);
  const paused = !!activeScope && owned?.id === activeScope && owned.seatLimit === 0;
  const controller = useMemo(() => new WorkspaceController(store, activeScope), [store, activeScope]);
  useEffect(() => {
    controller.attach();
    controller.clearSelection();
    return () => controller.detach(true);
  }, [controller]);
  return <div className="present-library">
    <a className="skip-link" href="#saved-presentations-title">Skip to presentations</a>
    <WorkspaceHeader scope={activeScope} hidePlan={!showPersonal} />
    <main className="library-main">
      <div className="library-switch-row">
        <WorkspaceSwitcher scope={activeScope} workspaces={options} showPersonal={showPersonal} />
        {personal && owned && owned.seatLimit > 0 &&
          <a className="button secondary" href={workspaceHref(owned.id)}>Upload and assign a deck</a>}
        {selected && selected.role !== "owner" && <p aria-live="polite">
          {credits.isFetching ? "Loading workspace credits…" :
            balance == null ? "Workspace credit balance is unavailable." :
            <>Workspace credits remaining <strong>{formatCredits(balance)}</strong></>}
        </p>}
        {selected && team && team.id === activeScope &&
          <a className="button secondary" href="#workspace-members-title">Workspace members</a>}
      </div>
      {(personal || selected) && <SavedPresentations
        controller={controller}
        scope={activeScope}
        canManage={personal || manage}
        canUpload={personal || ((manage || teamRole === "user") && !!team?.seatLimit)}
        notifyOnCreditLimit={personal || selected?.role === "owner"}
        members={manage && activeScope ? activeMembers : undefined}
      />}
      {activeScope && !selected && !paused && (query.isLoading || query.isFetching
        ? <p role="status">Opening workspace…</p>
        : <p role="alert">This shared workspace is unavailable.</p>)}
      {!activeScope && !personal && (credits.isError ?
        <p role="alert">We could not load your workspace access.</p> :
        credits.isLoading ? <p role="status">Opening workspace…</p> :
        memberCredits?.workspaceOnly && <p>{options.length ?
          "Choose a workspace to open your presentations." : "You have no active workspace."}</p>)}
      {query.error && !activeScope && <p role="status">Shared workspaces could not be loaded.</p>}
      {teamQuery.isError && selected?.role !== "owner" && <p role="alert">Could not load workspace members.</p>}
      {selected && team && team.id === activeScope &&
        <SharedWorkspacePanel team={team} scope={activeScope} ownerName={selected.name} />}
    </main>
  </div>;
}
