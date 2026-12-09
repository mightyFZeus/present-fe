import { api } from "@/store/services/api";
import { invalidResponse, isRecord, uuid } from "@/lib/api/responseHelpers";
import { isPresentationId } from "./libraryHelpers";

export const workspaceRoles = ["admin", "user", "member"] as const;
export type InvitationRole = typeof workspaceRoles[number];
export type WorkspaceRole = "owner" | InvitationRole;
export const workspaceRoleNames: Record<WorkspaceRole, string> = {
  owner: "Super Admin",
  admin: "Admin",
  user: "User",
  member: "Member",
};

export function managesWorkspace(role?: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export interface SharedWorkspace {
  id: string;
  name: string;
  role: WorkspaceRole;
}
export interface WorkspaceMember {
  id: string;
  name: string;
  email?: string;
  role?: InvitationRole;
  manageBilling?: boolean;
}
export interface WorkspaceInvite {
  id: string;
  email: string;
  expiresAt: string;
  role?: InvitationRole;
  manageBilling?: boolean;
}
export interface OwnedWorkspace {
  id: string;
  seatLimit: number;
  role?: WorkspaceRole;
  plan?: string;
  manageBilling?: boolean;
  members: WorkspaceMember[];
  invites: WorkspaceInvite[] | null;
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

type TeamMutation = { workspaceId: string; id: string };
type InviteInput = { workspaceId?: string; email: string; role: InvitationRole; manageBilling: boolean };

function teamPath(workspaceId?: string) {
  return workspaceId ? "/v1/workspaces/" + uuid(workspaceId) : "/v1/workspaces";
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
    workspaceTeam: build.query<OwnedWorkspace, string>({
      query: (workspaceId) => ({ url: teamPath(workspaceId) + "/team" }),
      providesTags: tags,
      keepUnusedDataFor: 0,
    }),
    inviteWorkspaceMember: build.mutation<WorkspaceInvite, InviteInput>({
      query: ({ workspaceId, ...data }) => ({
        url: teamPath(workspaceId) + "/invites",
        method: "POST",
        data,
      }),
      invalidatesTags: tags,
    }),
    revokeWorkspaceInvite: build.mutation<null, TeamMutation>({
      query: ({ workspaceId, id }) => ({
        url: teamPath(workspaceId) + "/invites/" + uuid(id),
        method: "DELETE",
        expectNoContent: true,
      }),
      invalidatesTags: tags,
    }),
    removeWorkspaceMember: build.mutation<null, TeamMutation>({
      query: ({ workspaceId, id }) => ({
        url: teamPath(workspaceId) + "/members/" + uuid(id),
        method: "DELETE",
        expectNoContent: true,
      }),
      invalidatesTags: tags,
    }),
    changeWorkspaceRole: build.mutation<null, TeamMutation & { role: InvitationRole; manageBilling: boolean }>({
      query: ({ workspaceId, id, ...data }) => ({
        url: teamPath(workspaceId) + "/members/" + uuid(id),
        method: "PATCH",
        expectNoContent: true,
        data,
      }),
      invalidatesTags: tags,
    }),
  }),
});
export const {
  useWorkspacesQuery,
  useMemberCreditsQuery,
  useWorkspaceTeamQuery,
  useChangeWorkspaceRoleMutation,
  useInviteWorkspaceMemberMutation,
  useRevokeWorkspaceInviteMutation,
  useRemoveWorkspaceMemberMutation,
} = workspacesApi;
