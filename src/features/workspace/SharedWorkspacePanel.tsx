"use client";

import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import {
  useInviteWorkspaceMemberMutation,
  useRemoveWorkspaceMemberMutation,
  useRevokeWorkspaceInviteMutation,
  type OwnedWorkspace,
  type SharedWorkspace,
} from "./workspacesApi";
import { workspaceHref } from "./workspaceScope";
import "./sharedWorkspace.css";

export function WorkspaceSwitcher({ scope, workspaces, showPersonal }: {
  scope: string;
  workspaces: SharedWorkspace[];
  showPersonal: boolean;
}) {
  if (!scope && !workspaces.length) return null;
  return <nav aria-label="Choose workspace" className="shared-workspace-switcher">
    {/* Page navigation clears presentation and live state before the HTTP scope changes. */}
    {showPersonal && <a href={workspaceHref()} aria-current={!scope ? "page" : undefined}>Personal</a>}
    {workspaces.map((workspace) => <a
      key={workspace.id}
      href={workspaceHref(workspace.id)}
      aria-current={scope === workspace.id ? "page" : undefined}
    >{workspace.role === "owner" ? "Your shared workspace" : `${workspace.name}’s workspace`}</a>)}
  </nav>;
}

export function SharedWorkspacePanel({ team }: { team: OwnedWorkspace }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [invite, sending] = useInviteWorkspaceMemberMutation();
  const [remove, removing] = useRemoveWorkspaceMemberMutation();
  const [revoke, revoking] = useRevokeWorkspaceInviteMutation();
  const reserved = team.members.length + team.invites.length;
  const busy = sending.isLoading || removing.isLoading || revoking.isLoading;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      await invite(email.trim()).unwrap();
      setEmail("");
      setMessage("Invitation sent.");
    } catch (cause) {
      setError(workspaceError(cause));
    }
  }
  async function cancel(id: string, pending: boolean) {
    setMessage("");
    setError("");
    try {
      if (pending) await revoke(id).unwrap();
      else await remove(id).unwrap();
      setMessage(pending ? "Invitation revoked." : "Member removed.");
    } catch (cause) {
      setError(workspaceError(cause));
    }
  }
  return <section className="shared-workspace-panel" aria-labelledby="workspace-members-title">
    <h2 id="workspace-members-title">Workspace members</h2>
    <p>{team.seatLimit > 0
      ? `${reserved} of ${team.seatLimit} member seats reserved. Pending invites count toward the limit.`
      : "Member access is paused until your workspace has an eligible plan."}</p>
    {team.seatLimit > 0 && <form className="shared-invite-form" onSubmit={submit}>
      <label>Invite by email <input
        type="email"
        autoComplete="off"
        required
        maxLength={254}
        value={email}
        onChange={(event) => setEmail(event.currentTarget.value)}
        disabled={busy || reserved >= team.seatLimit}
      /></label>
      <button type="submit" className="button secondary" disabled={busy || reserved >= team.seatLimit}>
        <UserPlus size={16} aria-hidden="true" />{sending.isLoading ? "Sending…" : "Send invite"}
      </button>
    </form>}
    {team.members.length > 0 && <ul className="shared-member-list">
      {team.members.map((member) => <li key={member.id}>
        <span><strong>{member.name || member.email}</strong><small>{member.email}</small></span>
        <button className="text-button" type="button" disabled={busy} onClick={() => void cancel(member.id, false)}>
          Remove
        </button>
      </li>)}
    </ul>}
    {team.invites.length > 0 && <ul className="shared-member-list">
      {team.invites.map((invitation) => <li key={invitation.id}>
        <span><strong>{invitation.email}</strong><small>Invitation pending</small></span>
        <button className="text-button" type="button" disabled={busy} onClick={() => void cancel(invitation.id, true)}>
          Revoke invite
        </button>
      </li>)}
    </ul>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
  </section>;
}

function workspaceError(error: unknown) {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return "The workspace could not be updated. Try again.";
}
