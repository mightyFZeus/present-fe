"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

export function useHeaderMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const mobile = window.matchMedia("(max-width: 760px)");
    const close = () => setOpen(false);
    function dismiss(event: Event) {
      if (!menu.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    mobile.addEventListener("change", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      mobile.removeEventListener("change", close);
    };
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    if (!open || event.key !== "Escape") return;
    event.stopPropagation();
    setOpen(false);
    toggle.current?.focus();
  }

  function onClick(event: MouseEvent) {
    if ((event.target as Element).closest("a")) setOpen(false);
  }

  return {
    id,
    open,
    container: { ref: menu, onKeyDown, onClick },
    button: {
      ref: toggle,
      "aria-expanded": open,
      "aria-controls": id,
      onClick: () => setOpen(value => !value),
    },
  };
}

export function NavigationMenu({ children }: { children: ReactNode }) {
  const { id, open, container, button } = useHeaderMenu();
  const Icon = open ? X : Menu;
  return <div className="landing-menu" {...container}>
    <button type="button" className="landing-menu-toggle" aria-label={open ? "Close menu" : "Open menu"} {...button}>
      <Icon size={23} aria-hidden="true" />
    </button>
    <div className="landing-links" id={id}>{children}</div>
  </div>;
}
