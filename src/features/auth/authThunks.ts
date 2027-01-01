import { milestone } from "@/features/analytics/analytics";
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { AppDispatch, AppStore } from "@/store/store";
import type { ApiThunkConfig } from "@/lib/api/thunkTypes";
import { request } from "@/lib/api/request";
import { invalidResponse, isRecord, unwrapData } from "@/lib/api/responseHelpers";
import { signInStarted, signInFailed, sessionEstablished, sessionRenewed, sessionCleared, restoreStarted, restoreFinished } from "./authSlice";
import { orderedCookieRequest, cookieCoordinationError } from "./authSessionHelpers";
import type { PublicUser, SignedInSession } from "./authTypes";

function readSession(value: unknown): {
  onboardingRequired: boolean;
  accessToken: string;
  expiresAt: number;
  browserSessionId: string | null;
  user: PublicUser;
} | undefined {
  if (!isRecord(value) || typeof value.accessToken !== "string" ||
      !value.accessToken || typeof value.expiresIn !== "number" ||
      !Number.isFinite(value.expiresIn) || value.expiresIn <= 0 || !isRecord(value.user)) return;
  if (value.onboardingRequired !== undefined && typeof value.onboardingRequired !== "boolean") return;
  const user = value.user;
  if (["id", "firstName", "lastName", "createdAt", "updatedAt"].some((key) => typeof user[key] !== "string")) return;
  try {
    // This unverified decode is ONLY an expiry bound; the backend verifies tokens.
    const payload = value.accessToken.split(".")[1];
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded: unknown = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
    if (!isRecord(decoded) || typeof decoded.exp !== "number" || !Number.isFinite(decoded.exp)) return;
    const expiresAt = Math.min(Date.now() + value.expiresIn * 1000, decoded.exp * 1000);
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) return;
    return {
      onboardingRequired: value.onboardingRequired === true,
      accessToken: value.accessToken,
      expiresAt,
      browserSessionId: typeof decoded.sid === "string" && decoded.sid ? decoded.sid : null,
      user: {
        id: user.id as string,
        firstName: user.firstName as string,
        lastName: user.lastName as string,
        createdAt: user.createdAt as string,
        updatedAt: user.updatedAt as string,
      },
    };
  } catch { return; }
}

function requestRenewal(context: Parameters<typeof request>[1]) {
  return request({
    url: "/v1/users/auth/refresh",
    method: "POST",
    data: {},
    authenticated: false,
    cookieSession: true,
  }, context);
}

export const renewSession = () => async (
  dispatch: AppDispatch,
  getState: AppStore["getState"],
  extra: ApiThunkConfig["extra"],
): Promise<boolean> => {
  const { generation, loginAttempt: attempt, browserSessionId, user } = getState().auth;
  if (!browserSessionId || !user) return false;
  const current = () => extra.isCurrent(generation) && getState().auth.loginAttempt === attempt;
  const result = await orderedCookieRequest(extra.origin, () => {
    if (!current()) return Promise.resolve({
      error: { status: "STALE_SESSION" as const, message: "The session changed." },
      meta: { generation },
    });
    return requestRenewal({ dispatch, extra, signal: new AbortController().signal });
  }).catch(cookieCoordinationError);
  if (!current()) return false;
  if (result.error) {
    if (result.error.status === 401 || result.error.status === 403) {
      dispatch(sessionCleared({ reason: "Session expired. Sign in again." }));
    }
    return false;
  }
  const session = readSession(unwrapData(result.data));
  if (!session) return false;
  if (session.user.id !== user.id || session.browserSessionId !== browserSessionId) {
    dispatch(sessionCleared({ reason: "The browser session changed. Sign in again." }));
    return false;
  }
  dispatch(sessionRenewed({ generation, attempt, ...session }));
  return true;
};

const signInRequest = createAsyncThunk<
  SignedInSession, { credentialId: string }, ApiThunkConfig
>("auth/signIn", async ({ credentialId }, context) => {
  const idToken = context.extra.takeCredential(credentialId);
  context.dispatch(signInStarted());
  const { generation, loginAttempt: attempt } = context.getState().auth;
  const current = () => context.extra.isCurrent(generation) &&
    context.getState().auth.loginAttempt === attempt;
  const fail = (message: string) => {
    if (current()) context.dispatch(signInFailed({ generation, attempt, message }));
  };
  if (!idToken?.trim() || idToken.length > 16_384) {
    fail("A valid Google ID token is required.");
    return context.rejectWithValue({ status: 400, message: "A valid Google ID token is required." });
  }
  const result = await orderedCookieRequest(context.extra.origin, async () => {
    if (!current()) return { error: { status: "STALE_SESSION" as const, message: "The sign-in was superseded." } };
    return request({
      url: "/v1/users/auth/google", method: "POST", data: { idToken },
      authenticated: false, cookieSession: true,
    }, context);
  }).catch(cookieCoordinationError);
  if (result.error) { fail(result.error.message); return context.rejectWithValue(result.error); }
  if (!current()) return context.rejectWithValue({ status: "STALE_SESSION", message: "The sign-in was superseded." });
  const session = readSession(unwrapData(result.data));
  if (!session) { fail("The backend returned an invalid session."); return context.rejectWithValue(invalidResponse()); }
  context.dispatch(sessionEstablished({ generation, attempt, ...session }));
  milestone("login");
  return { user: session.user, expiresAt: session.expiresAt };
});

// Google credentials stay in a one-use runtime handle, not Redux action arguments.
export function signInWithGoogle(store: AppStore, idToken: string) {
  return store.dispatch(signInRequest({ credentialId: store.resources.putCredential(idToken) }));
}

export const restoreSession = createAsyncThunk<void, void, ApiThunkConfig>(
  "auth/restoreSession", async (_, context) => {
    context.dispatch(restoreStarted());
    const { generation, loginAttempt: attempt } = context.getState().auth;
    const current = () => context.extra.isCurrent(generation) &&
      context.getState().auth.loginAttempt === attempt;
    const result = await orderedCookieRequest(context.extra.origin, async () => {
      if (!current()) return { error: { status: "STALE_SESSION" as const, message: "Restoration was superseded." } };
      const restored = await request({
        url: "/v1/users/auth/session", authenticated: false, cookieSession: true,
      }, context);
      return restored.error?.status === 401 && current() && !context.signal.aborted
        ? requestRenewal(context) : restored;
    }).catch(cookieCoordinationError);
    if (!current()) return;
    if (result.error) {
      context.dispatch(restoreFinished({ generation, attempt,
        message: result.error.status === 401 || result.error.status === 404
          ? undefined : result.error.status === "CONFIGURATION_ERROR"
          ? result.error.message : "Your session could not be restored. Retry or sign in.",
      }));
      return;
    }
    const session = readSession(unwrapData(result.data));
    if (!session) {
      context.dispatch(restoreFinished({ generation, attempt, message: "This session has ended. Retry or sign in." }));
      return;
    }
    context.dispatch(sessionEstablished({ generation, attempt, ...session }));
  },
);

// Redux cleanup is synchronous; cookie clearing is ordered after older logins.
export const logout = () => (dispatch: AppDispatch, getState: AppStore["getState"], extra: ApiThunkConfig["extra"]) => {
  dispatch(sessionCleared({ signedOut: true }));
  const { generation, loginAttempt: attempt } = getState().auth;
  const current = () => extra.isCurrent(generation) && getState().auth.loginAttempt === attempt && getState().auth.signedOut;
  // Broadcast the current user intent once; a late HTTP completion never rebroadcasts.
  extra.notifySignOut?.();
  return orderedCookieRequest(extra.origin, async () => {
    const result = await request({
      url: "/v1/users/auth/logout", method: "POST", data: {}, authenticated: false, cookieSession: true,
    }, { extra, dispatch, signal: new AbortController().signal });
    if (result.error && current()) {
      dispatch(sessionCleared({ signedOut: true, reason: "Signed out here. Browser sign-out could not be confirmed; sign in again to replace it." }));
    }
  }).catch(() => {
    if (current()) dispatch(sessionCleared({ signedOut: true,
      reason: "Signed out here. Browser sign-out could not be confirmed; sign in again to replace it.",
    }));
  });
};

type PasswordCredentials = { email: string; password: string };
export type WorkspaceInviteCredentials = {
  token: string;
  email: string;
  temporaryPassword: string;
};
type InviteRegistration = WorkspaceInviteCredentials & { password: string };

// The sign-in request holds credentials in a closure. Redux only receives
// sanitized state transitions and the same session payload as Google sign-in.
export async function signInWithPassword(
  store: AppStore,
  credentials: PasswordCredentials | InviteRegistration,
) {
  store.dispatch(signInStarted());
  const { generation, loginAttempt: attempt } = store.getState().auth;
  const current = () => store.resources.isCurrent(generation) &&
    store.getState().auth.loginAttempt === attempt;
  const registration = "token" in credentials;
  const result = await orderedCookieRequest(store.resources.origin, async () => {
    if (!current()) return { error: { status: "STALE_SESSION" as const, message: "The sign-in was superseded." } };
    return request({
      url: registration ? "/v1/users/auth/invite" : "/v1/users/auth/password",
      method: "POST",
      data: credentials,
      authenticated: false,
      cookieSession: true,
    }, { dispatch: store.dispatch, extra: store.resources, signal: new AbortController().signal });
  }).catch(cookieCoordinationError);
  if (!current()) return { error: "The sign-in was superseded." };
  const data = result.error ? undefined : unwrapData(result.data);
  const session = readSession(data);
  const owner = isRecord(data) && typeof data.workspaceId === "string" ? data.workspaceId : undefined;
  if (!session || (registration && !owner)) {
    const message = result.error?.message ?? "The backend returned an invalid session.";
    store.dispatch(signInFailed({ generation, attempt, message }));
    return { error: message };
  }
  store.dispatch(sessionEstablished({ generation, attempt, ...session }));
  if (!registration) milestone("login");
  return { workspaceId: owner };
}
