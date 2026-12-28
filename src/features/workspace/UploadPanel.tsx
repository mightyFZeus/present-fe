"use client";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { FileUp, LoaderCircle, X } from "lucide-react";
import { acceptedDocuments, documentTypes } from "@/features/presentations/documentFormats";
import { useAppSelector, useAppStore } from "@/store/hooks";
import type { WorkspaceController } from "./WorkspaceController";
import type { WorkspaceMember } from "./workspacesApi";

export function UploadPanel({ controller, library = false, shared, onUploaded, members }: {
  controller: WorkspaceController;
  library?: boolean;
  shared: boolean;
  members?: WorkspaceMember[];
  onUploaded?(id: string): void;
}) {
  const store = useAppStore();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const auth = useAppSelector((state) => !!state.auth.accessToken);
  const upload = useAppSelector((state) => state.workspace.upload);
  const hasSelection = useAppSelector((state) => !!state.workspace.deck);
  const selected = !library && hasSelection;
  const uploadFile = async (file: File) => {
    const generation = store.getState().auth.generation;
    const selectedIDs = members?.filter((member) => selectedMembers.includes(member.id)).map((member) => member.id);
    const operation = controller.upload(file, selectedIDs);
    const intent = store.getState().workspace.upload.intent;
    const presentation = await operation;
    const current = store.getState();
    if (presentation && mounted.current && current.auth.generation === generation &&
      current.workspace.upload.intent === intent && current.workspace.deck?.id === presentation.id) {
      onUploaded?.(presentation.id);
    }
  };
  const disabled = !auth || upload.status === "uploading";
  const drop = (event: DragEvent) => {
    event.preventDefault();
    if (disabled) return;
    if (event.dataTransfer.files.length === 1) void uploadFile(event.dataTransfer.files[0]);
  };
  return <section className={`upload-section ${selected ? "has-deck" : ""}`} aria-labelledby="upload-title">
    <div className="section-heading"><h2 id="upload-title">{selected ? "Replace presentation" : "Add a presentation"}</h2></div>
    <p className="upload-privacy" id="upload-privacy">{shared
      ? "Active workspace members can preview this upload. Roles and assignments determine who can present it."
      : "Only you can view this file in your personal workspace."}</p>
    {members && <fieldset className="shared-deck-members" disabled={disabled}>
      <legend>Assign this deck to members</legend>
      {members.length > 0 ?
        <p className="supporting">Select the members who can present this deck.</p> :
        <p className="supporting">
          <a href="#workspace-members-title">Invite a member</a> and wait for them to accept.
        </p>}
      {members.map((member) => <label key={member.id}>
        <input type="checkbox" checked={selectedMembers.includes(member.id)} onChange={(event) => {
          const checked = event.currentTarget.checked;
          setSelectedMembers((previous) => checked
            ? [...previous, member.id] : previous.filter((id) => id !== member.id));
        }} />
        {member.name || member.email || "Workspace member"}
      </label>)}
    </fieldset>}
    <div className={`upload-drop ${disabled ? "disabled" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={drop}>
      <FileUp size={25} strokeWidth={1.5} aria-hidden="true" />
      <p>Choose a document or slide deck.</p>
      <input ref={input} id="presentation-file-input" className="presentation-file-input" type="file" accept={acceptedDocuments} aria-describedby="presentation-file-hint upload-privacy" aria-label="Presentation file" disabled={disabled} tabIndex={-1} onChange={(event) => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
        if (file) void uploadFile(file);
      }} />
      <button type="button" className="button secondary" aria-describedby="presentation-file-hint upload-privacy" disabled={disabled} onClick={() => input.current?.click()}>{upload.status === "uploading" ? <><LoaderCircle size={16} className="spin" aria-hidden="true" /> Uploading…</> : selected ? "Choose another file" : "Choose a file"}</button>
      <span className="file-hint" id="presentation-file-hint">
        Up to 30 MB and 50 pages or slides<br />{documentTypes}
      </span>
      {auth && upload.status !== "uploading" && <span className="drop-hint">or drag and drop a file</span>}
    </div>
    {upload.status === "uploading" && <button className="text-button cancel-upload" onClick={() => controller.cancelUpload()}><X size={14} aria-hidden="true" /> Cancel upload</button>}
    {!auth && <p className="supporting">Sign in before uploading a presentation.</p>}
    {upload.error && <p className="error-text" role="alert">{upload.error}</p>}
  </section>;
}
