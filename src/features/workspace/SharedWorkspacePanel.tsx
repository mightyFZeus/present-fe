"use client";

import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import {
  managesWorkspace,
  useChangeWorkspaceRoleMutation,
  useInviteWorkspaceMemberMutation,
  useRemoveWorkspaceMemberMutation,
  useRevokeWorkspaceInviteMutation,
  workspaceRoleNames,
  workspaceRoles,
  type InvitationRole,
  type WorkspaceMember,
  type OwnedWorkspace,
  type SharedWorkspace,
} from "./workspacesApi";
import { workspaceBillingHref, workspaceHref } from "./workspaceScope";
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

const roleDescriptions: Record<InvitationRole, string> = {
  admin: "Manages the workspace, decks, and team.",
  user: "Uploads and edits their own decks.",
  member: "Previews shared decks and presents assigned decks.",
};

function WorkspaceRoleFields({ owner, role, billing, onChange }: {
  owner: boolean;
  role: InvitationRole;
  billing: boolean;
  onChange(role: InvitationRole, billing: boolean): void;
}) {
  return <>
    <label>Role <select value={role} onChange={(event) => onChange(event.currentTarget.value as InvitationRole, false)}>
      {workspaceRoles.filter((value) => owner || value !== "admin").map((value) =>
        <option key={value} value={value}>{workspaceRoleNames[value]}</option>)}
    </select></label>
    {owner && role === "admin" && <label className="workspace-billing-permission">
      <input type="checkbox" checked={billing} onChange={(event) => onChange(role, event.currentTarget.checked)} />
      Can manage billing
    </label>}
  </>;
}

function WorkspaceMemberRoleForm({ owner, member, busy, save }: {
  owner: boolean;
  member: WorkspaceMember;
  busy: boolean;
  save(role: InvitationRole, manageBilling: boolean): Promise<void>;
}) {
  const savedRole = member.role ?? "member";
  const savedBilling = member.manageBilling === true;
  const [draft, setDraft] = useState<{ role: InvitationRole; billing: boolean }>();
  const { role, billing } = draft ?? { role: savedRole, billing: savedBilling };
  return <form className="shared-invite-form" aria-label={"Change role for " + (member.name || member.email || "member")}
    onSubmit={(event) => {
      event.preventDefault();
      void save(role, billing);
    }}>
    <WorkspaceRoleFields owner={owner} role={role} billing={billing}
      onChange={(nextRole, nextBilling) => setDraft({ role: nextRole, billing: nextBilling })} />
    <button type="submit" className="button secondary" disabled={busy || (role === savedRole && billing === savedBilling)}>
      Save role
    </button>
  </form>;
}

export function SharedWorkspacePanel({ team, scope, ownerName }: {
  team: OwnedWorkspace;
  scope: string;
  ownerName?: string;
}) {
  const own = (team.role ?? "owner") === "owner";
  const manager = managesWorkspace(team.role ?? "owner");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitationRole>("member");
  const [billing, setBilling] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [invite, sending] = useInviteWorkspaceMemberMutation();
  const [confirmRemoval, setConfirmRemoval] = useState<string>();
  const [remove, removing] = useRemoveWorkspaceMemberMutation();
  const [revoke, revoking] = useRevokeWorkspaceInviteMutation();
  const [updateRole, updating] = useChangeWorkspaceRoleMutation();
  const invites = team.invites ?? [];
  const reserved = team.members.length + invites.length;
  const busy = sending.isLoading || removing.isLoading || revoking.isLoading || updating.isLoading;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      await invite({ workspaceId: scope, email: email.trim(), role, manageBilling: billing }).unwrap();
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
      const target = { workspaceId: scope, id };
      if (pending) await revoke(target).unwrap();
      else await remove(target).unwrap();
      if (!pending) setConfirmRemoval(undefined);
      setMessage(pending ? "Invitation revoked." : "Member removed.");
    } catch (cause) {
      setError(workspaceError(cause));
    }
  }
  async function saveRole(id: string, nextRole: InvitationRole, manageBilling: boolean) {
    setMessage("");
    setError("");
    try {
      await updateRole({ workspaceId: team.id, id, role: nextRole, manageBilling }).unwrap();
      setMessage("Role saved.");
    } catch (cause) {
      setError(workspaceError(cause));
    }
  }
  return <section className="shared-workspace-panel" aria-labelledby="workspace-members-title">
    <h2 id="workspace-members-title">Workspace members</h2>
    <p>Your role is {workspaceRoleNames[team.role ?? "owner"]}.
      {team.plan && <> Workspace plan <span className="workspace-plan-name">{team.plan}</span>.</>}
    </p>
    {team.manageBilling && <a className="button secondary" href={workspaceBillingHref(team.id)}>Manage workspace billing</a>}
    {manager && <p>{team.seatLimit > 0
      ? (reserved + " of " + team.seatLimit + " seats in use, including pending invites.")
      : "Member access is paused until your workspace has an eligible plan."}</p>}
    {manager && team.seatLimit > 0 && <form className="shared-invite-form" onSubmit={submit}>
      <label>Invite by email <input
        type="email"
        autoComplete="off"
        required
        maxLength={254}
        value={email}
        onChange={(event) => setEmail(event.currentTarget.value)}
        disabled={busy || reserved >= team.seatLimit}
      /></label>
      <WorkspaceRoleFields owner={own} role={role} billing={billing} onChange={(nextRole, nextBilling) => {
        setRole(nextRole);
        setBilling(nextBilling);
      }} />
      <button type="submit" className="button secondary" disabled={busy || reserved >= team.seatLimit}>
        <UserPlus size={16} aria-hidden="true" />{sending.isLoading ? "Sending…" : "Send invite"}
      </button>
      <p className="workspace-role-description">{roleDescriptions[role]}</p>
    </form>}
    <ul className="shared-member-list">
      <li><span><strong>{ownerName || "Workspace owner"}</strong><small>Super Admin</small></span></li>
      {team.members.map((member) => {
        const memberRole = member.role ?? "member";
        const canEditRole = manager && (own || memberRole !== "admin");
        return <li key={member.id}>
          <span><strong>{member.name || member.email || "Workspace member"}</strong>
            <small>{workspaceRoleNames[memberRole]}{member.manageBilling ? " · Billing access" : ""}</small>
            {member.name && member.email && <small>{member.email}</small>}
          </span>
          {canEditRole && <div className="workspace-member-actions">
            {team.seatLimit > 0 && confirmRemoval !== member.id && <details key={memberRole + ":" + member.manageBilling}>
              <summary>Edit role<span className="sr-only"> for {member.name || member.email || "member"}</span></summary>
              <WorkspaceMemberRoleForm
                owner={own}
                member={member}
                busy={busy}
                save={(nextRole, manageBilling) => saveRole(member.id, nextRole, manageBilling)}
              />
            </details>}
            <button key="remove-toggle" className={confirmRemoval === member.id ? "button secondary" : "text-button"}
              type="button" disabled={busy} aria-expanded={confirmRemoval === member.id}
              onClick={() => setConfirmRemoval(confirmRemoval === member.id ? undefined : member.id)}>
              {confirmRemoval === member.id ? "Cancel" : "Remove"}
              <span className="sr-only"> {member.name || member.email || "member"}</span>
            </button>
            {confirmRemoval === member.id && <button className="text-button" type="button" disabled={busy}
              onClick={() => void cancel(member.id, false)}>
              Confirm removal<span className="sr-only"> of {member.name || member.email || "member"}</span>
            </button>}
          </div>}
        </li>;
      })}
    </ul>
    {invites.length > 0 && <ul className="shared-member-list">
      {invites.map((invitation) => <li key={invitation.id}>
        <span><strong>{invitation.email}</strong>
          <small>{workspaceRoleNames[invitation.role ?? "member"]} · Invitation pending</small>
        </span>
        {manager && (own || invitation.role !== "admin") &&
          <button className="text-button" type="button" disabled={busy} onClick={() => void cancel(invitation.id, true)}>
            Revoke invite
          </button>}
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
