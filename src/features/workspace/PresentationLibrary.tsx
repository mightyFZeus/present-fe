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
import { memberWorkspaceScope, useMemberCreditsQuery, useWorkspacesQuery } from "./workspacesApi";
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
  const selected = options.find((option) => option.id === activeScope);
  const balance = memberCredits?.balances.find((entry) => entry.workspaceId === activeScope)?.remainingCredits;
  const team = query.currentData?.owned;
  const paused = !!activeScope && team?.id === activeScope && team.seatLimit === 0;
  const controller = useMemo(() => new WorkspaceController(store), [store]);
  useEffect(() => {
    controller.attach();
    controller.clearSelection();
    return () => controller.detach(true);
  }, [controller]);
  return <div className="present-library">
    <a className="skip-link" href="#saved-presentations-title">Skip to presentations</a>
    <WorkspaceHeader scope={activeScope} hidePlan={!showPersonal} />
    <main className="library-main">
      <WorkspaceSwitcher scope={activeScope} workspaces={options} showPersonal={showPersonal} />
      {personal && team && team.seatLimit > 0 &&
        <p><a className="button secondary" href={workspaceHref(team.id)}>Upload and assign a deck</a></p>}
      {selected?.role === "member" && <p aria-live="polite">
        {credits.isFetching ? "Loading workspace credits…" :
          balance == null ? "Workspace credit balance is unavailable." :
          <>Workspace credits remaining <strong>{formatCredits(balance)}</strong></>}
      </p>}
      {(personal || selected) && <SavedPresentations
        controller={controller}
        scope={activeScope}
        canManage={personal || selected?.role === "owner"}
        canUpload={personal || (selected?.role === "owner" && !!team?.seatLimit)}
        members={selected?.role === "owner" ? team?.members.slice(0, team.seatLimit) : undefined}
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
      {team && (personal || team.id === activeScope) && <SharedWorkspacePanel team={team} />}
    </main>
  </div>;
}
