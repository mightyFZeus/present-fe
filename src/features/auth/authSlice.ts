import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { PublicUser } from "./authTypes";

export interface AuthState {
  accessToken: string | null;
  user: PublicUser | null;
  onboardingRequired: boolean;
  expiresAt: number | null;
  browserSessionId: string | null;
  generation: number;
  loginAttempt: number;
  isSigningIn: boolean;
  error: string | null;
  restoreStatus: "idle" | "restoring" | "ready";
  restoreFailed: boolean;
  signedOut: boolean;
}

const initialState: AuthState = {
  accessToken: null,
  user: null,
  onboardingRequired: false,
  expiresAt: null,
  browserSessionId: null,
  generation: 0,
  loginAttempt: 0,
  isSigningIn: false,
  error: null,
  restoreStatus: "idle",
  restoreFailed: false,
  signedOut: false,
};

const slice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    restoreStarted(state) {
      state.loginAttempt += 1;
      state.restoreStatus = "restoring";
      state.restoreFailed = false;
      state.error = null;
    },
    restoreFinished(state, action: PayloadAction<{
      generation: number; attempt: number; message?: string;
    }>) {
      if (state.generation !== action.payload.generation ||
          state.loginAttempt !== action.payload.attempt) return;
      state.restoreStatus = "ready";
      state.restoreFailed = !!action.payload.message;
      state.error = action.payload.message ?? null;
    },
    signInStarted(state) {
      state.restoreStatus = "ready";
      state.restoreFailed = false;
      state.signedOut = false;
      state.loginAttempt += 1;
      state.isSigningIn = true;
      state.error = null;
    },
    signInFailed(state, action: PayloadAction<{
      generation: number;
      attempt: number;
      message: string;
    }>) {
      if (state.generation !== action.payload.generation ||
          state.loginAttempt !== action.payload.attempt) return;
      state.isSigningIn = false;
      state.error = action.payload.message;
    },
    sessionEstablished(state, action: PayloadAction<{
      generation: number;
      attempt: number;
      accessToken: string;
      expiresAt: number;
      browserSessionId?: string | null;
      user: PublicUser;
      onboardingRequired?: boolean;
    }>) {
      if (state.generation !== action.payload.generation ||
          state.loginAttempt !== action.payload.attempt) return;
      state.restoreStatus = "ready";
      state.restoreFailed = false;
      state.signedOut = false;
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.onboardingRequired = action.payload.onboardingRequired === true;
      state.expiresAt = action.payload.expiresAt;
      state.browserSessionId = action.payload.browserSessionId ?? null;
      state.generation += 1;
      state.isSigningIn = false;
      state.error = null;
    },
    sessionRenewed(state, action: PayloadAction<{
      generation: number;
      attempt: number;
      accessToken: string;
      expiresAt: number;
      browserSessionId: string | null;
      user: PublicUser;
      onboardingRequired?: boolean;
    }>) {
      const session = action.payload;
      if (state.generation !== session.generation || state.loginAttempt !== session.attempt ||
          state.user?.id !== session.user.id || !state.browserSessionId ||
          state.browserSessionId !== session.browserSessionId) return;
      state.accessToken = session.accessToken;
      state.expiresAt = session.expiresAt;
      state.user = session.user;
      state.onboardingRequired = session.onboardingRequired === true;
    },
    sessionCleared(state, action: PayloadAction<{ reason?: string; signedOut?: boolean; bootstrapPending?: boolean } | undefined>) {
      state.restoreStatus = action.payload?.bootstrapPending ? "idle" : "ready";
      state.restoreFailed = false;
      state.signedOut = action.payload?.signedOut ?? false;
      state.accessToken = null;
      state.user = null;
      state.onboardingRequired = false;
      state.expiresAt = null;
      state.browserSessionId = null;
      state.generation += 1;
      state.loginAttempt += 1;
      state.isSigningIn = false;
      state.error = action.payload?.reason ?? null;
    },
  },
});

export const { signInStarted, signInFailed, sessionEstablished, sessionRenewed, sessionCleared, restoreStarted, restoreFinished } = slice.actions;
export const authReducer = slice.reducer;
