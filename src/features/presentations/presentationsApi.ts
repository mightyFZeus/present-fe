import { api } from "@/store/services/api";
import { presentationPath } from "@/lib/api/responseHelpers";
import type { NavigationProposal, NavigationSnapshot } from "@/features/live/liveTypes";
import type { Presentation, PresentationPage, PresentationSlide, RetrievalMatch } from "./presentationTypes";

type PresentationQuery = string | { id: string; workspaceId: string };

function scopedPresentation(query: PresentationQuery) {
  return typeof query === "string" ? { id: query, workspaceId: "" } : query;
}

export const presentationsApi = api.injectEndpoints({
  endpoints: (build) => ({
    listPresentations: build.infiniteQuery<PresentationPage, string | void, string>({
      infiniteQueryOptions: {
        initialPageParam: "",
        getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
      },
      query: ({ pageParam, queryArg }) => {
        const query = new URLSearchParams({ limit: "20" });
        if (pageParam) query.set("cursor", pageParam);
        return {
          url: `/v1/presentations?${query.toString()}`,
          workspaceId: queryArg || "",
          reportUpload: !pageParam,
        };
      },
      providesTags: [{ type: "Presentations", id: "LIST" }],
    }),
    renamePresentation: build.mutation<Presentation, { presentationId: string; filename: string; workspaceId?: string }>({
      query: ({ presentationId, filename, workspaceId }) => ({
        workspaceId,
        url: presentationPath(presentationId),
        method: "PATCH",
        data: { filename },
      }),
      invalidatesTags: (_result, error, { presentationId }) => error ? [] : [
        { type: "Presentations", id: "LIST" },
        { type: "Presentations", id: presentationId },
      ],
    }),
    deletePresentation: build.mutation<null, PresentationQuery>({
      query: (args) => ({
        url: presentationPath(scopedPresentation(args).id),
        workspaceId: typeof args === "string" ? undefined : args.workspaceId,
        method: "DELETE",
        expectNoContent: true,
      }),
      invalidatesTags: (_result, error, args) => error ? [] : [
        { type: "Presentations", id: "LIST" },
        { type: "Presentations", id: scopedPresentation(args).id },
      ],
    }),
    presenterAssignments: build.query<{ memberIds: string[] }, { id: string; workspaceId: string }>({
      query: ({ id, workspaceId }) => ({
        url: presentationPath(id) + "/assignments",
        workspaceId,
      }),
      providesTags: (_result, _error, { id }) => [{ type: "Presentations", id }],
      keepUnusedDataFor: 0,
    }),
    updatePresenterAssignments: build.mutation<null, { id: string; workspaceId: string; memberIds: string[] }>({
      query: ({ id, workspaceId, memberIds }) => ({
        url: presentationPath(id) + "/assignments",
        method: "PUT",
        workspaceId,
        data: { memberIds },
        expectNoContent: true,
      }),
      invalidatesTags: (_result, error, { id }) => error ? [] : [
        { type: "Presentations", id },
        { type: "Presentations", id: "LIST" },
      ],
    }),
    getPresentation: build.query<Presentation, PresentationQuery>({
      query: (args) => {
        const { id, workspaceId } = scopedPresentation(args);
        return { url: presentationPath(id), workspaceId };
      },
      providesTags: (_result, _error, args) => [{ type: "Presentations", id: scopedPresentation(args).id }],
    }),
    getPresentationSlides: build.query<PresentationSlide[], PresentationQuery>({
      query: (args) => {
        const { id, workspaceId } = scopedPresentation(args);
        return { url: `${presentationPath(id)}/slides`, workspaceId };
      },
      providesTags: (_result, _error, args) => [{ type: "Presentations", id: scopedPresentation(args).id }],
    }),
    retrievePresentation: build.mutation<RetrievalMatch[], { presentationId: string; query: string }>({
      query: ({ presentationId, query }) => ({
        url: `${presentationPath(presentationId)}/retrieve`,
        method: "POST",
        data: { query },
        timeoutMs: 185_000,
      }),
    }),
    proposePresentation: build.mutation<NavigationProposal, {
      presentationId: string;
      transcript: string;
      snapshot: NavigationSnapshot;
    }>({
      query: ({ presentationId, transcript, snapshot }) => ({
        url: `${presentationPath(presentationId)}/propose`,
        method: "POST",
        data: { transcript, snapshot },
        timeoutMs: 185_000,
      }),
    }),
  }),
});
export const {
  useListPresentationsInfiniteQuery,
  useGetPresentationQuery,
  usePresenterAssignmentsQuery,
  useUpdatePresenterAssignmentsMutation,
  useGetPresentationSlidesQuery,
  useRetrievePresentationMutation,
  useProposePresentationMutation,
} = presentationsApi;
