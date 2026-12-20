import axios from "axios";
import type { ApiRuntime } from "@/lib/api/ApiRuntime";
import type { ApiResult } from "@/lib/api/apiTypes";
import { request, type RequestContext } from "@/lib/api/request";
import { invalidResponse, isRecord, unwrapData } from "@/lib/api/responseHelpers";
import { startUploadTimer } from "@/lib/api/uploadTiming";
import { isPresentationId } from "@/features/workspace/libraryHelpers";

const uploads = "/v1/presentations/uploads";
type UploadContext = RequestContext & { extra: ApiRuntime };

function trustedTarget(value: string, id: string, kind = "source") {
  try {
    const url = new URL(value);
    const path = url.pathname.split("/");
    return url.origin === "https://s3.los.brimble.io" && !url.username && !url.password &&
      !url.hash && path.length === 7 && /^[a-z0-9.-]+$/i.test(path[1]) &&
      path[2] === "presentations" && path[3] === id && path[4] === "direct" &&
      path[5] === kind && /^[0-9a-f]{64}$/.test(path[6]) &&
      url.searchParams.has("X-Amz-Signature");
  } catch {
    return false;
  }
}

function partPlan(value: unknown, size: number) {
  if (!isRecord(value) || value.mode !== "parts" || !Array.isArray(value.urls) ||
      typeof value.uploadId !== "string" || !isPresentationId(value.uploadId) ||
      typeof value.partSize !== "number" || !Number.isSafeInteger(value.partSize) ||
      value.partSize < 5 * 1024 ** 2 || value.urls.length !== Math.ceil(size / value.partSize) ||
      value.urls.length < 2 || value.urls.length > 4) return;
  let partId = "", key = "";
  const urls: string[] = [];
  for (const address of value.urls) {
    if (typeof address !== "string" || !trustedTarget(address, value.uploadId, "parts")) return;
    const url = new URL(address);
    const id = url.searchParams.get("uploadId");
    if (!id || id.length > 1024 || url.searchParams.getAll("uploadId").length !== 1 ||
        url.searchParams.getAll("partNumber").length !== 1 ||
        url.searchParams.get("partNumber") !== String(urls.length + 1) ||
        (urls.length && (id !== partId || key !== url.pathname))) return;
    key = url.pathname;
    partId = id;
    urls.push(address);
  }
  return { uploadId: value.uploadId, partId, urls, width: value.partSize };
}

async function putParts(
  file: File, plan: NonNullable<ReturnType<typeof partPlan>>,
  runtime: ApiRuntime, signal: AbortSignal, timer: ReturnType<typeof startUploadTimer>,
) {
  const stop = new AbortController();
  const combined = AbortSignal.any([signal, stop.signal]);
  const sent = new Map<number, number>();
  const jobs = plan.urls.map(async (url, index) => {
    const part = file.slice(index * plan.width, (index + 1) * plan.width, "application/pdf");
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await runtime.client.request({
          method: "PUT", url, data: part, signal: combined, timeout: 120_000,
          headers: { "Content-Type": "application/pdf" }, responseType: "text",
          withCredentials: false, withXSRFToken: false,
          onUploadProgress(event) {
            if (event.loaded !== part.size || event.total !== part.size) return;
            const now = performance.now();
            const stamp = event.event?.timeStamp;
            sent.set(index, stamp > 0 && stamp <= now ? stamp : now);
          },
        });
        return response.headers.etag;
      } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (combined.aborted || attempt || !axios.isAxiosError(error) ||
            (status && status < 500 && status !== 408 && status !== 429)) throw error;
        sent.delete(index);
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  });
  try {
    const tags = await Promise.all(jobs);
    if (sent.size === plan.urls.length) timer.sentAt(Math.max(...sent.values()));
    // The API can list parts if a storage proxy did not expose ETag.
    return tags.every((tag) => typeof tag === "string" && tag.length > 0 && tag.length <= 256)
      ? tags : [];
  } catch {
    stop.abort();
    await Promise.allSettled(jobs);
    return null;
  }
}

// Signed URLs and Files never enter Redux actions, caches or API error messages.
export async function sendDocument(
  file: File, memberIds: string[] | undefined, workspaceId: string, context: UploadContext,
): Promise<ApiResult> {
  const { extra, signal } = context;
  const { generation } = extra.auth();
  const meta = { generation };
  const interrupted = () => signal.aborted || !extra.isCurrent(generation);
  const cancelled: ApiResult = {
    error: { status: "CANCELLED", message: "The upload was cancelled." }, meta,
  };
  const multipart = () => {
    if (interrupted()) return cancelled;
    const data = new FormData();
    data.append("document", file);
    if (memberIds) data.append("memberIds", JSON.stringify(memberIds));
    return request({
      url: "/v1/presentations", method: "POST", data, timeoutMs: 110_000,
      measureUpload: true, workspaceId,
    }, context);
  };

  const data = { filename: file.name, size: file.size, memberIds };
  const timer = startUploadTimer();
  const complete = async (uploadId: string, parts?: { partId: string; partTags: string[] }) => {
    if (interrupted()) return cancelled;
    // A lost response can still mean the API queued the deck. Never resubmit.
    const result = await request({
      url: uploads + "/" + uploadId + "/complete", method: "POST",
      workspaceId, data: { ...data, ...parts }, timeoutMs: 45_000,
    }, context);
    if (interrupted()) return cancelled;
    if (result.error) return result;
    const deck = unwrapData<unknown>(result.data);
    if (result.meta.status !== 202 || !isRecord(deck) || deck.id !== uploadId) {
      return { error: invalidResponse(), meta };
    }
    result.meta.uploadTiming = timer.finish();
    return result;
  };

  if (typeof AbortSignal.any === "function" && file.size >= 10 * 1024 ** 2 && /\.pdf$/i.test(file.name)) {
    const reservation = await request({
      url: uploads + "/parts", method: "POST", data, workspaceId, timeoutMs: 18_000,
    }, context);
    if (interrupted()) return cancelled;
    if (reservation.error) {
      if (![404, 405, 503].includes(Number(reservation.error.status))) return reservation;
    } else {
      const grant = unwrapData<unknown>(reservation.data);
      if (isRecord(grant) && grant.mode === "multipart") return multipart();
      const plan = partPlan(grant, file.size);
      if (!plan) return { error: invalidResponse(), meta };
      const scope = extra.requestSignal(signal);
      let tags;
      try {
        tags = await putParts(file, plan, extra, scope.signal, timer);
      } finally {
        scope.release();
      }
      if (interrupted()) return cancelled;
      if (tags) return complete(plan.uploadId, { partId: plan.partId, partTags: tags });
      // No completion call ran. A fresh one-piece upload cannot duplicate the deck.
    }
  }
  const start = await request({ url: uploads, method: "POST", data, workspaceId }, context);
  if (interrupted()) return cancelled;
  if (start.error) {
    // Older APIs do not expose the reservation route. Never mask auth or billing errors.
    if ([404, 405, 503].includes(Number(start.error.status))) return multipart();
    return start;
  }
  const grant = unwrapData<unknown>(start.data);
  if (isRecord(grant) && grant.mode === "multipart") return multipart();
  if (!isRecord(grant) || grant.mode !== "direct" || typeof grant.uploadId !== "string" ||
      !isPresentationId(grant.uploadId) || typeof grant.url !== "string" ||
      !trustedTarget(grant.url, grant.uploadId) || typeof grant.contentType !== "string" ||
      !/^[a-z]+\/[a-z0-9.+-]+$/i.test(grant.contentType)) {
    return { error: invalidResponse(), meta };
  }

  const scope = extra.requestSignal(signal);
  try {
    // Use the signed destination only here. The API client's Bearer and workspace
    // headers are request-specific and never belong on a storage request.
    await extra.client.request({
      url: grant.url, method: "PUT", data: file, timeout: 240_000,
      withCredentials: false, withXSRFToken: false, signal: scope.signal,
      headers: { "Content-Type": grant.contentType, "If-None-Match": "*" },
      onUploadProgress: timer.progress, responseType: "text",
    });
  } catch {
    if (scope.signal.aborted || interrupted()) return cancelled;
    // No deck exists before completion. The cleanup job expires unused objects.
    return multipart();
  } finally {
    scope.release();
  }
  if (interrupted()) return cancelled;
  return complete(grant.uploadId);
}
