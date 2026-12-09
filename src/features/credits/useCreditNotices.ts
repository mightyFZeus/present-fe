"use client";

import { useEffect } from "react";
import type { PresentationSummary } from "@/features/presentations/presentationTypes";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { creditBalanceObserved, creditPreparationsObserved } from "./creditNoticeSlice";

export function useCreditBalanceNotice(balance: number | null | undefined) {
  const store = useAppStore();
  const generation = useAppSelector((state) => state.auth.generation);
  useEffect(() => {
    const auth = store.getState().auth;
    if (balance != null && auth.accessToken && auth.generation === generation) {
      store.dispatch(creditBalanceObserved(balance));
    }
  }, [balance, generation, store]);
}

type PreparationStatus = Pick<PresentationSummary, "id" | "status" | "error">;

export function usePreparationCreditNotice(presentations: readonly PreparationStatus[], enabled = true) {
  const store = useAppStore();
  const generation = useAppSelector((state) => state.auth.generation);
  useEffect(() => {
    const auth = store.getState().auth;
    if (enabled && presentations.length && auth.accessToken && auth.generation === generation) {
      store.dispatch(creditPreparationsObserved(presentations));
    }
  }, [enabled, generation, presentations, store]);
}
