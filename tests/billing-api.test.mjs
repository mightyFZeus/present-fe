import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import axios from "axios";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { AppRouterContext } from "vinext/shims/internal/app-router-context";

process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
const load = createRequire(import.meta.url);
load.extensions[".css"] = () => {};
const { setNavigationContext } = load("next/navigation");
const { BillingPage } = load("../src/features/billing/BillingPage.tsx");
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

function fixture(t, responseForPath, inspectRequest = () => {}) {
  const client = axios.create({ adapter: async (config) => {
    assert.equal(config.headers.get("Authorization"), "Bearer billing-test-token");
    inspectRequest(config);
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

test("a top-up checkout shows the price and starts its own Paystack payment", async (t) => {
  const checkout = {
    reference: "prezntly-topup-22222222-2222-4222-8222-222222222222",
    authorizationUrl: "https://checkout.paystack.com/test-top-up",
  };
  const store = fixture(t, { "/v1/billing/top-up": checkout }, (config) => {
    assert.equal(config.url, "/v1/billing/top-up");
    assert.equal(config.method, "post");
    assert.deepEqual(JSON.parse(config.data), { amountNaira: 1_000 });
  });
  assert.deepEqual(
    await store.dispatch(billingApi.endpoints.startCreditTopUp.initiate(1_000)).unwrap(),
    checkout,
  );

  setNavigationContext({
    pathname: "/billing",
    searchParams: new URLSearchParams({ topUp: "1" }),
    params: {},
  });
  t.after(() => setNavigationContext(null));

  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(BillingPage),
  ));
  assert.match(html, />Add credits<\/h1>/);
  assert.match(html, /₦10 per credit. Minimum top-up ₦1,000. Credits expire after 12 months./);
  assert.match(html, />100 credits<\/p>/);
});

test("the Paystack return redirects to Workspace only once the API reports payment", async (t) => {
  const reference = "prezntly-topup-22222222-2222-4222-8222-222222222222";
  const url = `/v1/billing/payments/${reference}`;
  const responses = { [url]: { reference, status: "pending" } };
  const store = fixture(t, responses);
  const receipt = store.dispatch(billingApi.endpoints.getBillingPayment.initiate(reference));
  t.after(() => receipt.unsubscribe());
  await receipt.unwrap();

  setNavigationContext({
    pathname: "/billing/return",
    searchParams: new URLSearchParams({ trxref: reference }),
    params: {},
  });
  t.after(() => setNavigationContext(null));

  const effects = [];
  const destinations = [];
  t.mock.method(React, "useEffect", (effect) => effects.push(effect));
  const router = { replace: (path) => destinations.push(path) };

  function renderPayment() {
    const html = renderToStaticMarkup(React.createElement(AppRouterContext.Provider, { value: router },
      React.createElement(Provider, { store }, React.createElement(BillingPage, { returning: true })),
    ));
    for (const effect of effects.splice(0)) effect();
    return html;
  }

  assert.match(renderPayment(), /Waiting for Paystack to confirm/);
  assert.deepEqual(destinations, []);

  responses[url] = { reference, status: "superseded" };
  await receipt.refetch().unwrap();
  assert.match(renderPayment(), /This checkout is closed/);
  assert.deepEqual(destinations, []);

  responses[url] = { reference, status: "paid" };
  await receipt.refetch().unwrap();
  assert.match(renderPayment(), /Payment confirmed/);
  assert.deepEqual(destinations, ["/workspace"]);
});

test("checkout still rejects a URL from a different host", async (t) => {
  const store = fixture(t, {
    "/v1/billing/checkout": { reference, authorizationUrl: "https://example.com/checkout" },
  });
  const request = store.dispatch(billingApi.endpoints.startCheckout.initiate("starter"));
  await assert.rejects(request.unwrap(), { status: "INVALID_RESPONSE" });
});
