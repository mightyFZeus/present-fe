import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import axios from "axios";

process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
const load = createRequire(import.meta.url);
const { makeStore } = load("../src/store/store.ts");
const { sessionEstablished, sessionCleared } = load("../src/features/auth/authSlice.ts");
const { billingApi } = load("../src/features/billing/billingApi.ts");

const owner = "11111111-1111-4111-8111-111111111111";
const reference = "prezntly-22222222-2222-4222-8222-222222222222";
const date = "2026-12-01T08:00:00Z";
const subscription = {
  status: "none",
  plan: null,
  periodStart: null,
  periodEnd: null,
  remainingCredits: 0,
  pendingReference: null,
};

function fixture(t, responseForPath) {
  const client = axios.create({ adapter: async (config) => {
    assert.equal(config.headers.get("Authorization"), "Bearer billing-test-token");
    return {
      config,
      status: 200,
      data: { data: responseForPath[config.url] },
      headers: {},
      statusText: "OK",
    };
  } });
  const store = makeStore({ client });
  store.dispatch(sessionEstablished({
    generation: 0,
    attempt: 0,
    expiresAt: Date.now() + 60_000,
    accessToken: "billing-test-token",
    user: { id: owner, firstName: "Ayo", lastName: "Ola", createdAt: date, updatedAt: date },
  }));
  t.after(() => store.dispatch(sessionCleared()));
  return store;
}

test("billing endpoints accept responses that use the shared API envelope", async (t) => {
  const checkout = { reference, authorizationUrl: "https://checkout.paystack.com/test-checkout" };
  const payment = { reference, status: "pending" };
  const store = fixture(t, {
    "/v1/billing/subscription": subscription,
    "/v1/billing/checkout": checkout,
    [`/v1/billing/payments/${reference}`]: payment,
  });
  const endpoint = billingApi.endpoints;
  const status = store.dispatch(endpoint.getBillingSubscription.initiate(owner));
  const receipt = store.dispatch(endpoint.getBillingPayment.initiate(reference));
  t.after(() => { status.unsubscribe(); receipt.unsubscribe(); });
  assert.deepEqual(await status.unwrap(), subscription);
  assert.deepEqual(await store.dispatch(endpoint.startCheckout.initiate("starter")).unwrap(), checkout);
  assert.deepEqual(await receipt.unwrap(), payment);
});

test("checkout still rejects a URL from a different host", async (t) => {
  const store = fixture(t, {
    "/v1/billing/checkout": { reference, authorizationUrl: "https://example.com/checkout" },
  });
  const request = store.dispatch(billingApi.endpoints.startCheckout.initiate("starter"));
  await assert.rejects(request.unwrap(), { status: "INVALID_RESPONSE" });
});
