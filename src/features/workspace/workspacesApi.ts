import { api } from "@/store/services/api";
import { invalidResponse, isRecord, uuid } from "@/lib/api/responseHelpers";
import { isPresentationId } from "./libraryHelpers";

export interface SharedWorkspace {
  id: string;
  name: string;
  role: "owner" | "member";
}
export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
}
export interface WorkspaceInvite {
  id: string;
  email: string;
  expiresAt: string;
}
export interface OwnedWorkspace {
  id: string;
  seatLimit: number;
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
}
export interface Workspaces {
  workspaces: SharedWorkspace[];
  owned?: OwnedWorkspace;
}

interface WorkspaceMemberBalance {
  workspaceId: string;
  remainingCredits: number | null;
}

interface WorkspaceMemberCredits {
  workspaceOnly: boolean;
  balances: WorkspaceMemberBalance[];
}

function isMemberCredits(value: unknown): value is WorkspaceMemberCredits {
  return isRecord(value) && typeof value.workspaceOnly === "boolean" &&
    Array.isArray(value.balances) && value.balances.every((entry: unknown) =>
      isRecord(entry) && typeof entry.workspaceId === "string" && isPresentationId(entry.workspaceId) &&
      (entry.remainingCredits === null || (
        typeof entry.remainingCredits === "number" && Number.isFinite(entry.remainingCredits) &&
        entry.remainingCredits >= 0
      )));
}

export function memberWorkspaceScope(scope: string, credits: WorkspaceMemberCredits | undefined) {
  return scope || (credits?.workspaceOnly && credits.balances.length === 1 ? credits.balances[0].workspaceId : "");
}

const tags = [{ type: "Workspaces" as const, id: "LIST" }];
export const workspacesApi = api.injectEndpoints({
  endpoints: (build) => ({
    workspaces: build.query<Workspaces, void>({
      query: () => ({ url: "/v1/workspaces" }),
      providesTags: tags,
    }),
    memberCredits: build.query<WorkspaceMemberCredits, string>({
      async queryFn(_actor, _api, _options, baseQuery) {
        const result = await baseQuery({ url: "/v1/workspaces/member-credits" });
        if (result.error) return { error: result.error };
        return isMemberCredits(result.data) ? { data: result.data } : { error: invalidResponse() };
      },
      keepUnusedDataFor: 0,
    }),
    inviteWorkspaceMember: build.mutation<WorkspaceInvite, string>({
      query: (email) => ({
        url: "/v1/workspaces/invites",
        method: "POST",
        data: { email },
      }),
      invalidatesTags: tags,
    }),
    revokeWorkspaceInvite: build.mutation<null, string>({
      query: (id) => ({
        url: `/v1/workspaces/invites/${uuid(id)}`,
        method: "DELETE",
        expectNoContent: true,
      }),
      invalidatesTags: tags,
    }),
    removeWorkspaceMember: build.mutation<null, string>({
      query: (id) => ({
        url: `/v1/workspaces/members/${uuid(id)}`,
        method: "DELETE",
        expectNoContent: true,
      }),
      invalidatesTags: tags,
    }),
  }),
});
export const {
  useWorkspacesQuery,
  useMemberCreditsQuery,
  useInviteWorkspaceMemberMutation,
  useRevokeWorkspaceInviteMutation,
  useRemoveWorkspaceMemberMutation,
} = workspacesApi;
