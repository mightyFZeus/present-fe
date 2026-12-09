"use client";

import { useState, type FormEvent } from "react";
import { usePresenterAssignmentsQuery, useUpdatePresenterAssignmentsMutation } from "@/features/presentations/presentationsApi";
import type { WorkspaceMember } from "./workspacesApi";

export function DeckAssignments({ id, scope, members }: {
  id: string;
  scope: string;
  members: WorkspaceMember[];
}) {
  const args = { id, workspaceId: scope };
  const current = usePresenterAssignmentsQuery(args, { refetchOnMountOrArgChange: true });
  const [update, saving] = useUpdatePresenterAssignmentsMutation();
  const [draft, setDraft] = useState<string[]>();
  const [message, setMessage] = useState("");
  const selected = draft ?? current.currentData?.memberIds ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving.isLoading || !current.currentData || current.isError) return;
    setMessage("");
    try {
      await update({ ...args, memberIds: draft }).unwrap();
      setDraft(undefined);
      setMessage("Presenter assignments saved.");
    } catch (error) {
      setMessage(error && typeof error === "object" && "message" in error && typeof error.message === "string"
        ? error.message : "Could not save presenter assignments.");
    }
  }

  if (current.isError) return <p role="alert">Could not load presenter assignments.</p>;
  if (!current.currentData) return <p role="status">Loading presenter assignments…</p>;

  return <form onSubmit={(event) => void submit(event)}>
    <fieldset className="shared-deck-members" disabled={saving.isLoading}>
      <legend>Who can present?</legend>
      {members.map((member) => <label key={member.id}>
        <input type="checkbox" checked={selected.includes(member.id)} onChange={(event) => {
          const checked = event.currentTarget.checked;
          const allowed = members.filter((candidate) => selected.includes(candidate.id)).map((candidate) => candidate.id);
          setDraft(checked ? [...allowed, member.id] : allowed.filter((id) => id !== member.id));
        }} />
        {member.name || member.email || "Workspace member"}
      </label>)}
      {!members.length && <p>No active members to assign.</p>}
      <button className="button secondary" type="submit" disabled={!draft || saving.isLoading}>Save assignments</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>;
}
