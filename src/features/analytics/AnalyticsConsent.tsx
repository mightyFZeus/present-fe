"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { choice, configured, publicPage, saveChoice, stopAnalytics, visit, type Choice } from "./analytics";

const changed = "klydie:analytics-choice";
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  window.addEventListener("pageshow", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
    window.removeEventListener("pageshow", update);
  };
}

function useChoice() {
  return useSyncExternalStore(subscribe, () => configured() ? choice() : undefined, () => undefined);
}

export function Analytics() {
  const path = usePathname();
  const value = useChoice();
  useEffect(() => {
    if (value === "allow") visit(path);
    else if (value !== undefined) stopAnalytics();
  }, [path, value]);

  if (value !== null || !publicPage(path) || path === "/privacy") return null;
  return <aside className="analytics-notice" aria-label="Optional analytics">
    <p>Can we use cookies and analytics to see which pages and features people use?
      {" "}<a href="/privacy#cookies">Privacy settings</a></p>
    <Choices value={value} />
  </aside>;
}

export function AnalyticsSettings() {
  const value = useChoice();
  if (value === undefined) return null;
  return <div className="analytics-settings">
    <p role="status">{value === "allow" ? "Analytics are on in this browser." : "Analytics are off in this browser."}</p>
    <Choices value={value} />
  </div>;
}

function Choices({ value }: { value: Choice | null }) {
  const [error, setError] = useState(false);
  function select(next: Choice) {
    const saved = saveChoice(next);
    setError(!saved);
    window.dispatchEvent(new Event(changed));
  }
  return <>
    <div className="analytics-actions">
      <button type="button" disabled={value === "decline"} onClick={() => select("decline")}>
        {value === "allow" ? "Turn off analytics" : "Decline"}
      </button>
      <button type="button" disabled={value === "allow"} onClick={() => select("allow")}>Allow analytics</button>
    </div>
    {error && <p role="alert">Your browser couldn’t save this choice. Check your site settings and try again.</p>}
  </>;
}
