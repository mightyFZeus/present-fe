import { milestone } from "@/features/analytics/analytics";
import { api } from "@/store/services/api";
import type { AppStore } from "@/store/store";
import { renewSession } from "./authThunks";

type Names = { firstName: string; lastName: string };

const onboardingApi = api.injectEndpoints({
  endpoints: (build) => ({
    completeOnboarding: build.mutation<null, Names>({
      query: (data) => ({
        url: "/v1/users/me/onboarding",
        method: "POST",
        data,
        expectNoContent: true,
      }),
    }),
  }),
});

export async function confirmNames(store: AppStore, names: Names) {
  const { generation, loginAttempt, onboardingRequired } = store.getState().auth;
  if (!onboardingRequired) return;
  const firstName = names.firstName.trim();
  const lastName = names.lastName.trim();
  for (const name of [firstName, lastName]) {
    if (!/\p{L}/u.test(name) || /\p{Cc}/u.test(name) || [...name].length > 100) {
      return "Enter a first and last name. Each must contain a letter and be 100 characters or less.";
    }
  }

  const result = await store.dispatch(onboardingApi.endpoints.completeOnboarding.initiate(
    { firstName, lastName }, { track: false },
  ));
  const auth = store.getState().auth;
  if (auth.generation !== generation || auth.loginAttempt !== loginAttempt || !auth.onboardingRequired) return;
  if (result.error) return "We couldn’t save your name. Please try again.";

  // The pending token stays restricted. Only the server can grant workspace access.
  if (!await store.dispatch(renewSession()) || store.getState().auth.onboardingRequired) {
    return "Your name was saved. Reload the page to continue.";
  }
  milestone("onboarding_complete");
}
