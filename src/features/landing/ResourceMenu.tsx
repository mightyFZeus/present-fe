"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useHeaderMenu } from "./NavigationMenu";

export function ResourceMenu({ children }: { children: ReactNode }) {
  const { id, open, container, button } = useHeaderMenu();
  return <div className="resource-menu" {...container}>
    <Link href="/resources">Resources</Link>
    <button type="button" aria-label="Browse guides and use cases" {...button}>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    <div className="resource-menu-panel" id={id} hidden={!open}>
      {children}
    </div>
  </div>;
}
