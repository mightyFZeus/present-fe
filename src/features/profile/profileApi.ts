import type { PublicUser } from "@/features/auth/authTypes";
import { invalidResponse, isRecord } from "@/lib/api/responseHelpers";
import { api } from "@/store/services/api";

interface AccountProfile extends PublicUser {
  email: string | null;
  remainingCredits: number | null;
}

function isCurrentProfile(value: unknown, owner: string): value is AccountProfile {
  if (!isRecord(value)) return false;
  const { id, firstName, lastName, email, createdAt, updatedAt, remainingCredits } = value;
  return id === owner && typeof firstName === "string" && typeof lastName === "string" &&
    (email === null || typeof email === "string") &&
    typeof createdAt === "string" && Number.isFinite(Date.parse(createdAt)) &&
    typeof updatedAt === "string" && Number.isFinite(Date.parse(updatedAt)) &&
    (remainingCredits === null || (typeof remainingCredits === "number" &&
      Number.isFinite(remainingCredits) && remainingCredits >= 0));
}

export const profileApi = api.injectEndpoints({
  endpoints: (build) => ({
    getProfile: build.query<AccountProfile, string>({
      // The owner is only a cache key. The server identifies the account from the token.
      async queryFn(owner, _api, _options, baseQuery) {
        const result = await baseQuery({ url: "/v1/users/me" });
        if (result.error) return { error: result.error };
        if (!isCurrentProfile(result.data, owner)) return { error: invalidResponse() };
        return { data: result.data };
      },
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetProfileQuery } = profileApi;
