import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import axios from "axios";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";

const load = createRequire(import.meta.url);
process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
const { makeStore } = load("../src/store/store.ts");
const { sessionEstablished, sessionCleared } = load("../src/features/auth/authSlice.ts");
load.extensions[".css"] = () => {};
const { Profile } = load("../src/features/profile/Profile.tsx");
const { profileApi } = load("../src/features/profile/profileApi.ts");
const { billingApi } = load("../src/features/billing/billingApi.ts");

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const user = {
  id: owner,
  firstName: "Ayo",
  lastName: "Ola",
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};

function profileStore(t, getProfile, subscription) {
  const client = axios.create({ adapter: async (config) => {
    const isSubscription = config.url === "/v1/billing/subscription";
    assert.equal(config.url, isSubscription && subscription ? "/v1/billing/subscription" : "/v1/users/me");
    assert.equal(config.method, "get");
    assert.equal(config.headers.get("Authorization"), "Bearer example-token");
    return {
      config,
      status: 200,
      data: { data: isSubscription ? subscription : getProfile() },
      headers: {},
      statusText: "OK",
    };
  } });
  const store = makeStore({ client });
  store.dispatch(sessionEstablished({
    generation: 0,
    attempt: 0,
    expiresAt: Date.now() + 60_000,
    accessToken: "example-token",
    user,
  }));
  t.after(() => store.dispatch(sessionCleared()));
  return store;
}

test("a profile refresh distinguishes spending, zero credits and no credit account", async (t) => {
  const balances = [1000, 974.5, 0, null];
  const store = profileStore(t, () => ({
    ...user,
    email: "ayo@example.com",
    remainingCredits: balances.shift(),
  }));
  const entry = profileApi.endpoints.getProfile;
  const pending = store.dispatch(entry.initiate(owner));
  t.after(() => pending.unsubscribe());
  assert.equal((await pending.unwrap()).remainingCredits, 1000);
  for (const remaining of [974.5, 0, null]) {
    const refreshed = await pending.refetch().unwrap();
    assert.equal(refreshed.remainingCredits, remaining);
  }
  store.dispatch(sessionCleared());
  assert.equal(entry.select(owner)(store.getState()).data, undefined);
});

test("the profile query rejects a response belonging to another account", async (t) => {
  const store = profileStore(t, () => ({
    ...user,
    id: other,
    email: null,
    remainingCredits: 5,
  }));
  const pending = store.dispatch(profileApi.endpoints.getProfile.initiate(owner));
  t.after(() => pending.unsubscribe());
  await assert.rejects(pending.unwrap(), { status: "INVALID_RESPONSE" });
});

test("Profile shows plan and top-up credits beside Add credits", async (t) => {
  const store = profileStore(t, () => ({
    ...user,
    email: "ayo@example.com",
    remainingCredits: 1098,
  }), {
    status: "active",
    plan: "starter",
    periodStart: "2026-12-01T00:00:00Z",
    periodEnd: "2027-01-01T00:00:00Z",
    remainingCredits: 998,
    pendingReference: null,
  });
  const request = store.dispatch(profileApi.endpoints.getProfile.initiate(owner));
  const billing = store.dispatch(billingApi.endpoints.getBillingSubscription.initiate(owner));
  t.after(() => { request.unsubscribe(); billing.unsubscribe(); });
  await Promise.all([request.unwrap(), billing.unwrap()]);

  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(Profile),
  ));
  const balance = html.match(/<section class="profile-balance"[\s\S]+?<\/section>/)?.[0];
  assert.match(balance ?? "", /class="profile-credit-number">1,098<\/p>/);
  assert.match(balance ?? "", /href="\/billing\?topUp=1"[^>]*>Add credits<\/a>/);
});
