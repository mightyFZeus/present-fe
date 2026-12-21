import axios from "axios";
import type { UnknownAction } from "@reduxjs/toolkit";
import { sessionCleared } from "@/features/auth/authSlice";
import { creditLimitMessage, creditLimitReached, isCreditLimitMessage } from "@/features/credits/creditNoticeSlice";
import type { ApiRuntime } from "./ApiRuntime";
import type { ApiResult, AxiosQueryArgs } from "./apiTypes";
import { isRecord } from "./responseHelpers";
import { currentWorkspaceId } from "@/features/workspace/workspaceScope";
import { startUploadTimer } from "./uploadTiming";

export interface RequestContext {
  signal: AbortSignal;
  dispatch: (action: UnknownAction) => unknown;
  extra: unknown;
}

async function errorMessage(data: unknown): Promise<string> {
  if (data instanceof Blob && data.size <= 16_384) {
    try { data = JSON.parse(await data.text()); } catch { return "The request failed."; }
  }
  if (!isRecord(data) || typeof data.error !== "string") return "The request failed.";
  return isCreditLimitMessage(data.error) ? creditLimitMessage : data.error.slice(0, 512);
}

export async function request(
  args: AxiosQueryArgs,
  context: RequestContext,
): Promise<ApiResult> {
  const runtime = context.extra as ApiRuntime;
  const auth = runtime.auth();
  const generation = auth.generation;
  const meta = { generation };
  const authenticated = args.authenticated !== false;
  const renewable = authenticated && !!auth.browserSessionId;
  const workspace = authenticated && /^\/v1\/presentations(?:[/?]|$)/.test(args.url)
    ? args.workspaceId ?? currentWorkspaceId() : "";
  const memberRequest = !!workspace && workspace !== auth.user?.id;
  if (!runtime.origin || !args.url.startsWith("/") || args.url.startsWith("//") ||
      args.url.includes("\\") || new URL(args.url, runtime.origin).origin !== runtime.origin) {
    return { error: { status: "CONFIGURATION_ERROR", message: "Configure a valid HTTP backend origin and relative endpoint." }, meta };
  }
  const cookieEndpoint = args.url === "/v1/users/auth/google" ||
    args.url === "/v1/users/auth/session" || args.url === "/v1/users/auth/refresh" ||
    args.url === "/v1/users/auth/logout" || args.url === "/v1/users/auth/password" ||
    args.url === "/v1/users/auth/invite";
  if (args.cookieSession && (!cookieEndpoint || authenticated)) {
    return { error: { status: "CONFIGURATION_ERROR", message: "Invalid browser session request." }, meta };
  }
  // A cookie write must finish before the ordering lock releases.
  const mutation = args.cookieSession && args.method === "POST";
  const scope = mutation ? undefined : runtime.requestSignal(context.signal);
  const stateError = (): ApiResult | undefined => {
    if (!runtime.isCurrent(generation)) {
      return { error: { status: "STALE_SESSION", message: "The session changed." }, meta };
    }
    if (scope?.signal.aborted) {
      return { error: { status: "CANCELLED", message: "The request was cancelled." }, meta };
    }
  };
  const unavailable = (): ApiResult => ({
    error: { status: "NETWORK_ERROR", message: "The session could not be renewed. Please retry." },
    meta,
  });
  const validAccess = () => {
    const current = runtime.auth();
    return !!current.accessToken && (current.expiresAt ?? 0) > Date.now();
  };
  const report = authenticated && args.reportUpload ? runtime.takeUploadReport(workspace) : undefined;
  const send = async (token: string | null, canRetry: boolean): Promise<ApiResult> => {
    const timer = args.measureUpload ? startUploadTimer() : undefined;
    try {
      const response = await runtime.client.request({
        baseURL: runtime.origin,
        url: args.url,
        method: args.method ?? "GET",
        data: args.data,
        responseType: args.responseType ?? "json",
        timeout: args.timeoutMs ?? 15_000,
        onUploadProgress: timer?.progress,
        headers: authenticated ? {
          Authorization: `Bearer ${token}`,
          ...(args.responseType === "blob" && args.url.endsWith("/image") &&
            { Accept: "image/png, image/jpeg" }),
          ...(workspace && { "X-Workspace-ID": workspace }),
          ...(report && { "X-Upload-Timing": report }),
        } : undefined,
        signal: scope?.signal,
        withCredentials: args.cookieSession === true,
      });
      const error = stateError();
      if (error) return error;
      if (authenticated && !renewable && !validAccess()) {
        context.dispatch(sessionCleared({ reason: "Session expired." }));
        return { error: { status: 401, message: "Session expired." }, meta };
      }
      return {
        data: response.data,
        meta: { ...meta, status: response.status, ...(timer && { uploadTiming: timer.finish() }) },
      };
    } catch (error: unknown) {
      const interrupted = stateError();
      if (interrupted) return interrupted;
      if (axios.isCancel(error)) {
        return { error: { status: "CANCELLED", message: "The request was cancelled." }, meta };
      }
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (authenticated && status === 401 && canRetry && renewable) {
          const newer = runtime.auth().accessToken !== token && validAccess();
          const renewed = newer || await runtime.refreshAccess();
          const interrupted = stateError();
          if (interrupted) return interrupted;
          if (!renewed || !validAccess()) return unavailable();
          return send(runtime.auth().accessToken, false);
        }
        const message = await errorMessage(error.response?.data);
        const interrupted = stateError();
        if (interrupted) return interrupted;
        if (authenticated && !memberRequest && status === 409 && message === creditLimitMessage) {
          context.dispatch(creditLimitReached());
        }
        if (authenticated && status === 401 && runtime.auth().accessToken === token) {
          context.dispatch(sessionCleared({ reason: "Session expired. Sign in again." }));
        }
        return { error: { status: status ?? "NETWORK_ERROR", message }, meta };
      }
      return { error: { status: "NETWORK_ERROR", message: "The backend is unavailable." }, meta };
    }
  };
  try {
    const interrupted = stateError();
    if (interrupted) return interrupted;
    const expired = authenticated && !validAccess();
    if (expired) {
      if (renewable) {
        const renewed = await runtime.refreshAccess();
        const interrupted = stateError();
        if (interrupted) return interrupted;
        if (!renewed || !validAccess()) return unavailable();
      } else {
        if (auth.accessToken) context.dispatch(sessionCleared({ reason: "Session expired." }));
        return { error: { status: 401, message: "Sign in to continue." }, meta };
      }
    }
    return await send(runtime.auth().accessToken, !expired);
  } finally {
    scope?.release();
  }
}
