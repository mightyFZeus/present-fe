import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { PresentationSummary } from "@/features/presentations/presentationTypes";

export const creditLimitMessage = "not enough Klydie credits";

// The API and previously saved presentations can still return the original wording.
export function isCreditLimitMessage(message?: string) {
  return message === creditLimitMessage || message === "not enough Prezntly credits";
}

type PreparationStatus = Pick<PresentationSummary, "id" | "status" | "error">;

const initialState = {
  open: false,
  emptyBalance: false,
  preparing: {} as Record<string, true>,
};

const creditNotice = createSlice({
  name: "creditNotice",
  initialState,
  reducers: {
    creditLimitReached(state) {
      state.open = true;
    },
    creditBalanceObserved(state, action: PayloadAction<number>) {
      const empty = action.payload === 0;
      if (empty && !state.emptyBalance) state.open = true;
      state.emptyBalance = empty;
    },
    creditPreparationsObserved(state, action: PayloadAction<readonly PreparationStatus[]>) {
      for (const { id, status, error } of action.payload) {
        const key = `presentation:${id}`;
        if (status === "queued" || status === "processing") {
          state.preparing[key] = true;
        } else if ((status === "ready" || status === "failed") && state.preparing[key]) {
          delete state.preparing[key];
          if (status === "failed" && isCreditLimitMessage(error)) state.open = true;
        }
      }
    },
    creditNoticeDismissed(state) {
      state.open = false;
    },
    creditNoticeReset: () => initialState,
  },
});

export const {
  creditLimitReached,
  creditBalanceObserved,
  creditPreparationsObserved,
  creditNoticeDismissed,
  creditNoticeReset,
} = creditNotice.actions;
export const creditNoticeReducer = creditNotice.reducer;
