"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { setupListeners } from "@reduxjs/toolkit/query";
import { makeStore } from "@/store/store";
import { CreditNoticeDialog } from "@/features/credits/CreditNoticeDialog";
import { AuthSessionController } from "@/features/auth/AuthSessionController";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [{ store, serverState }] = useState(() => {
    const store = makeStore();
    // A suspended page can hydrate after browser session restoration updates the store.
    return { store, serverState: store.getState() };
  });
  useEffect(() => {
    const unsubscribe = setupListeners(store.dispatch);
    const session = new AuthSessionController(store);
    session.attach();
    return () => {
      unsubscribe();
      session.detach();
    };
  }, [store]);
  return <Provider store={store} serverState={serverState}>
    {children}
    <CreditNoticeDialog />
  </Provider>;
}
