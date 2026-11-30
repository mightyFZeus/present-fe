import { createAsyncThunk } from "@reduxjs/toolkit";
import type { ApiThunkConfig } from "@/lib/api/thunkTypes";
import { request, type RequestContext } from "@/lib/api/request";
import type { ApiRuntime } from "@/lib/api/ApiRuntime";
import { invalidResponse } from "@/lib/api/responseHelpers";
import type { ApiError } from "@/lib/api/apiTypes";
import { transcriptApi, transcriptPath, transcriptFinishKey } from "./transcriptApi";

type TranscriptRequest = { presentationId: string; transcriptId: string };
type TranscriptContext = RequestContext & { extra: ApiRuntime };

async function fetchTranscript(
  { presentationId, transcriptId }: TranscriptRequest,
  context: TranscriptContext,
) {
  const result = await request({
    url: `${transcriptPath(presentationId, transcriptId)}/download`,
    responseType: "blob",
  }, context);
  if (result.error) return { error: result.error };
  if (context.signal.aborted || !context.extra.isCurrent(result.meta.generation) ||
      !(result.data instanceof Blob) || result.data.size > 4 * 1024 * 1024 ||
      !result.data.type.startsWith("text/plain")) return { error: invalidResponse() };
  return { blob: result.data, generation: result.meta.generation };
}

export async function readTranscript(input: TranscriptRequest, context: TranscriptContext) {
  const result = await fetchTranscript(input, context);
  if (result.error) throw result.error;
  const text = await result.blob.text();
  if (context.signal.aborted || !context.extra.isCurrent(result.generation) ||
      (context.extra.auth().expiresAt ?? 0) <= Date.now()) throw invalidResponse();
  return text;
}

export const downloadTranscript = createAsyncThunk<void, TranscriptRequest, ApiThunkConfig>(
  "transcripts/download",
  async (input, context) => {
    const result = await fetchTranscript(input, context);
    if (result.error) return context.rejectWithValue(result.error);
    if (context.signal.aborted || !context.extra.isCurrent(result.generation)) {
      return context.rejectWithValue(invalidResponse());
    }
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    try {
      link.href = url;
      link.download = `prezntly-session-${input.transcriptId}.txt`;
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      URL.revokeObjectURL(url);
    }
  },
);

export const finishTranscript = createAsyncThunk<
  void, { presentationId: string; transcriptId: string }, ApiThunkConfig
>("transcripts/finish", async ({ presentationId, transcriptId }, context) => {
  const task = context.dispatch(transcriptApi.endpoints.finishTranscript.initiate(
    { presentationId, transcriptId },
    { fixedCacheKey: transcriptFinishKey(presentationId, transcriptId) },
  ));
  try { await task.unwrap(); }
  catch (error) { return context.rejectWithValue(error as ApiError); }
});
