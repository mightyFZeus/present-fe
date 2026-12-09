import { isPresentationId, presentationHref } from "./libraryHelpers";

export function workspaceId(value: string | string[] | undefined | null) {
  return typeof value === "string" && isPresentationId(value) ? value.toLowerCase() : "";
}

export function workspaceHref(id = "", presentation = "") {
  const path = presentation ? presentationHref(presentation) : "/workspace";
  return id ? `${path}?workspace=${encodeURIComponent(id)}` : path;
}

export function workspaceProfileHref(id = "") {
  return id ? "/profile?workspace=" + encodeURIComponent(id) : "/profile";
}

export function currentWorkspaceId() {
  if (typeof window === "undefined" || !/^\/workspace(?:\/|$)/.test(window.location.pathname)) return "";
  return workspaceId(new URLSearchParams(window.location.search).get("workspace"));
}


export function presentationQueryId(id: string, scope = currentWorkspaceId()) {
  return scope ? { id, workspaceId: scope } : id;
}
