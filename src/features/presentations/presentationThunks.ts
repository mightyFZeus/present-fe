import { milestone } from "@/features/analytics/analytics";
import { createAsyncThunk } from "@reduxjs/toolkit";
import { currentWorkspaceId } from "@/features/workspace/workspaceScope";
import { isPresentationId } from "@/features/workspace/libraryHelpers";
import type { AppStore } from "@/store/store";
import type { ApiThunkConfig } from "@/lib/api/thunkTypes";
import { creditPreparationsObserved } from "@/features/credits/creditNoticeSlice";
import { request } from "@/lib/api/request";
import { invalidResponse, presentationPath, unwrapData, uuid } from "@/lib/api/responseHelpers";
import { assetLoaded, assetRemoved } from "./assetsSlice";
import { presentationsApi } from "./presentationsApi";
import { sendDocument } from "./sourceUpload";
import { documentError } from "./documentFormats";
import type { AssetResource, Presentation } from "./presentationTypes";

const uploadRequest = createAsyncThunk<
  Presentation, { uploadId: string; memberIds?: string[]; workspaceId: string }, ApiThunkConfig
>("presentations/upload", async ({ uploadId, memberIds, workspaceId }, context) => {
  const file = context.extra.takeFile(uploadId);
  const error = documentError(file);
  if (!file || error) {
    return context.rejectWithValue({ status: 400, message: error || "Choose a file to upload." });
  }
  const result = await sendDocument(file, memberIds, workspaceId, context);
  if (!context.extra.isCurrent(result.meta.generation) || context.signal.aborted) {
    return context.rejectWithValue({ status: "CANCELLED", message: "The upload was cancelled." });
  }
  if (result.error) return context.rejectWithValue(result.error);
  const presentation = unwrapData<Presentation>(result.data);
  if (!presentation) return context.rejectWithValue(invalidResponse());
  if (result.meta.status === 202 && isPresentationId(presentation.id)) milestone("upload_accepted");
  const timing = result.meta.uploadTiming;
  if (result.meta.status === 202 && timing && isPresentationId(presentation.id) &&
      context.extra.isCurrent(result.meta.generation) && !context.signal.aborted) {
    console.info("presentation browser upload timing", {
      presentationId: presentation.id, sourceBytes: file.size, ...timing,
    });
    // The library refresh below sends the report without another request.
    context.extra.rememberUpload(workspaceId, presentation.id, timing);
  }
  const actor = context.extra.auth().user?.id;
  if (!workspaceId || workspaceId === actor) context.dispatch(creditPreparationsObserved([presentation]));
  context.dispatch(presentationsApi.util.invalidateTags([{ type: "Presentations", id: "LIST" }]));
  return presentation;
});

export function uploadPresentation(store: AppStore, file: File, memberIds?: string[], workspaceId = currentWorkspaceId()) {
  return store.dispatch(uploadRequest({ uploadId: store.resources.putFile(file), memberIds, workspaceId }));
}

function assetThunk(name: string, path: (args: { presentationId: string; slideId?: string }) => string) {
  return createAsyncThunk<
    AssetResource, { presentationId: string; slideId?: string }, ApiThunkConfig
  >(name, async (args, context) => {
    let url: string;
    try { url = path(args); }
    catch { return context.rejectWithValue({ status: 400, message: "A valid presentation/slide UUID is required." }); }
    const result = await request({ url, responseType: "blob" }, context);
    if (result.error) return context.rejectWithValue(result.error);
    if (context.signal.aborted || !(result.data instanceof Blob) || !context.extra.isCurrent(result.meta.generation)) {
      return context.rejectWithValue(invalidResponse());
    }
    const resource: AssetResource = {
      key: url,
      url: context.extra.replaceAsset(url, result.data),
      contentType: result.data.type,
      size: result.data.size,
    };
    context.dispatch(assetLoaded(resource));
    return resource;
  });
}

export const loadPresentationSource = assetThunk(
  "assets/source", ({ presentationId }) => `${presentationPath(presentationId)}/source`,
);
export const loadSlideImage = assetThunk(
  "assets/slide", ({ presentationId, slideId }) => `${presentationPath(presentationId)}/slides/${uuid(slideId ?? "")}/image`,
);
export const releaseAsset = createAsyncThunk<void, string | { key: string; url?: string }, ApiThunkConfig>(
  "assets/release", (input, context) => {
    const value = typeof input === "string" ? { key: input } : input;
    context.extra.releaseAsset(value.key, value.url);
    context.dispatch(assetRemoved(value));
  },
);
