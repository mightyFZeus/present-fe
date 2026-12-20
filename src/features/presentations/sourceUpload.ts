import type { ApiRuntime } from "@/lib/api/ApiRuntime";
import type { ApiResult } from "@/lib/api/apiTypes";
import { request, type RequestContext } from "@/lib/api/request";
import { invalidResponse, isRecord, unwrapData } from "@/lib/api/responseHelpers";
import { startUploadTimer } from "@/lib/api/uploadTiming";
import { isPresentationId } from "@/features/workspace/libraryHelpers";

const uploads = "/v1/presentations/uploads";
type UploadContext = RequestContext & { extra: ApiRuntime };

function trustedTarget(value: string, id: string) {
  try {
    const url = new URL(value);
    const path = url.pathname.split("/");
    return url.origin === "https://s3.los.brimble.io" && !url.username && !url.password &&
      !url.hash && path.length === 7 && /^[a-z0-9.-]+$/i.test(path[1]) &&
      path[2] === "presentations" && path[3] === id && path[4] === "direct" &&
      path[5] === "source" && /^[0-9a-f]{64}$/.test(path[6]) &&
      url.searchParams.has("X-Amz-Signature");
  } catch {
    return false;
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
  // Completion may have committed even if the browser missed its response.
  // Never resubmit the file or create another deck in that case.
  const result = await request({
    url: uploads + "/" + grant.uploadId + "/complete", method: "POST",
    workspaceId, data, timeoutMs: 45_000,
  }, context);
  if (interrupted()) return cancelled;
  if (result.error) return result;
  const deck = unwrapData<unknown>(result.data);
  if (result.meta.status !== 202 || !isRecord(deck) || deck.id !== grant.uploadId) {
    return { error: invalidResponse(), meta };
  }
  result.meta.uploadTiming = timer.finish();
  return result;
}
