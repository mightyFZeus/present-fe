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
const { BillingPage, UpgradeReview } = load("../src/features/billing/BillingPage.tsx");
const billingHooks = load("../src/features/billing/billingApi.ts");
const appHooks = load("../src/store/hooks.ts");
const profileHooks = load("../src/features/profile/profileApi.ts");
const { makeStore } = load("../src/store/store.ts");
const { sessionEstablished, sessionCleared } = load("../src/features/auth/authSlice.ts");
const { billingApi, currentPlanName } = load("../src/features/billing/billingApi.ts");

const owner = "11111111-1111-4111-8111-111111111111";
const paymentId = "22222222-2222-4222-8222-222222222222";
const reference = "prezntly-" + paymentId;
const topUpReference = "klydie-topup-" + paymentId;
const legacyTopUpReference = "prezntly-topup-" + paymentId;
const date = "2026-12-01T08:00:00Z";
const subscription = {
  status: "none",
  plan: null,
  periodStart: null,
  periodEnd: null,
  remainingCredits: 0,
  pendingReference: null,
};

const proof = { currency: "NGN", pricingProof: "test-proof" };

function fixture(t, responseForPath, inspectRequest = () => {}, region = proof) {
  const client = axios.create({ adapter: async (config) => {
    if (config.url === "/api/pricing-proof") {
      assert.equal(config.baseURL, "/");
      assert.equal(config.headers.has("Authorization"), false);
      assert.equal(config.headers.get("x-klydie-buyer"), owner);
      return { config, status: 200, data: region, headers: {}, statusText: "OK" };
    }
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
  const checkout = { currency: "NGN", amountMinor: 700000, reference, authorizationUrl: "https://checkout.paystack.com/test-checkout" };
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

test("checkout errors explain the next step without naming a provider", () => {
  const { checkoutErrorMessage } = billingHooks;
  const pending = checkoutErrorMessage({ message: "Paystack received your payment. Waiting for confirmation." });
  assert.match(pending, /wait for confirmation and don’t pay again/);
  const upgrade = checkoutErrorMessage({ message: "use the same Paystack payment mode as the original plan payment" });
  assert.match(upgrade, /Contact support before upgrading/);
  assert.doesNotMatch(pending + upgrade, /Paystack/i);
  assert.equal(checkoutErrorMessage({ message: "A checkout is pending." }), "A checkout is pending.");
  assert.equal(checkoutErrorMessage(), "Checkout is unavailable.");
});

test("billing recognizes both top-up prefixes without confusing them with plans", () => {
  const { isBillingReference, isCheckout } = billingHooks;
  const checkout = {
    currency: "NGN",
    amountMinor: 100000,
    authorizationUrl: "https://checkout.paystack.com/test",
  };
  for (const ref of [topUpReference, legacyTopUpReference]) {
    assert.ok(isBillingReference(ref));
    assert.ok(isCheckout({ ...checkout, reference: ref }, "topup"));
    assert.equal(isCheckout({ ...checkout, reference: ref }, "subscription"), false);
  }
  assert.equal(isCheckout({ ...checkout, reference }, "topup"), false);
  assert.equal(isBillingReference("klydie-" + paymentId), false);
  assert.equal(isBillingReference("klydie-topup-invalid"), false);
  assert.equal(isBillingReference(topUpReference + "/extra"), false);
});

test("a top-up checkout shows the price and starts its own Paystack payment", async (t) => {
  const checkout = {
    currency: "NGN",
    amountMinor: 100000,
    reference: topUpReference,
    authorizationUrl: "https://checkout.paystack.com/test-top-up",
  };
  const store = fixture(t, { "/v1/billing/top-up": checkout }, (config) => {
    assert.equal(config.url, "/v1/billing/top-up");
    assert.equal(config.method, "post");
    assert.deepEqual(JSON.parse(config.data), { ...proof, amountNaira: 1_000 });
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
  assert.match(html, /Enter at least ₦1,000. Extra credits expire after 12 months./);
  assert.match(html, /Continue to payment/);
  assert.doesNotMatch(html, /Paystack|per credit/);
  assert.match(html, />100 credits<\/p>/);
});

test("a legacy top-up return redirects to Workspace only once the API reports payment", async (t) => {
  const reference = legacyTopUpReference;
  const url = `/v1/billing/payments/${reference}`;
  const responses = {
    [url]: { reference, status: "pending" },
    "/v1/billing/subscription": { ...subscription, status: "active", plan: "starter" },
  };
  const store = fixture(t, responses);
  const receipt = store.dispatch(billingApi.endpoints.getBillingPayment.initiate(reference));
  const plan = store.dispatch(billingApi.endpoints.getBillingSubscription.initiate(owner));
  t.after(() => { receipt.unsubscribe(); plan.unsubscribe(); });
  await Promise.all([receipt.unwrap(), plan.unwrap()]);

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

  const pendingPage = renderPayment();
  assert.match(pendingPage, /Waiting for payment confirmation/);
  assert.doesNotMatch(pendingPage, /Paystack/);
  assert.match(pendingPage, /Current plan <strong>Starter<\/strong>/);
  assert.deepEqual(destinations, []);

  responses[url] = { reference, status: "superseded" };
  await receipt.refetch().unwrap();
  assert.match(renderPayment(), /This checkout is closed/);
  assert.deepEqual(destinations, []);

  responses[url] = { reference, status: "review_required" };
  await receipt.refetch().unwrap();
  assert.match(renderPayment(), /couldn’t apply it to the original billing period/);
  assert.match(renderPayment(), new RegExp(reference));
  assert.deepEqual(destinations, []);

  responses[url] = { reference, status: "paid" };
  await receipt.refetch().unwrap();
  assert.match(renderPayment(), /Payment confirmed/);
  assert.deepEqual(destinations, ["/workspace"]);
});

test("the current plan uses the active subscription and supports Custom", async (t) => {
  const path = "/v1/billing/subscription";
  const responses = { [path]: { ...subscription, status: "active", plan: "custom" } };
  const store = fixture(t, responses);
  const plan = store.dispatch(billingApi.endpoints.getBillingSubscription.initiate(owner));
  t.after(() => plan.unsubscribe());

  assert.equal(currentPlanName(await plan.unwrap()), "Custom");
  for (const status of ["pending", "expired", "none"]) {
    responses[path] = { ...subscription, status, plan: status === "none" ? null : "pro" };
    assert.equal(currentPlanName(await plan.refetch().unwrap()), "Free");
  }
  assert.equal(currentPlanName(undefined), undefined);
});

test("checkout still rejects a URL from a different host", async (t) => {
  const store = fixture(t, {
    "/v1/billing/checkout": { currency: "NGN", amountMinor: 700000, reference, authorizationUrl: "https://example.com/checkout" },
  });
  const request = store.dispatch(billingApi.endpoints.startCheckout.initiate("starter"));
  await assert.rejects(request.unwrap(), { status: "INVALID_RESPONSE" });
});

test("an expired plan shows its end date and the new monthly price", async (t) => {
  const expired = { ...subscription, plan: "starter", periodEnd: date, status: "expired" };
  const store = fixture(t, { "/v1/billing/subscription": expired });
  const plan = store.dispatch(billingApi.endpoints.getBillingSubscription.initiate(owner));
  t.after(() => plan.unsubscribe());
  await plan.unwrap();
  setNavigationContext({ pathname: "/billing", searchParams: new URLSearchParams({ plan: "pro" }), params: {} });
  t.after(() => setNavigationContext(null));
  const html = renderToStaticMarkup(React.createElement(Provider, { store }, React.createElement(BillingPage)));
  assert.match(html, /Free plan/);
  assert.match(html, /previous plan was Starter/);
  assert.match(html, /Cycle ended/);
  assert.doesNotMatch(html, /Next payment due/);
  assert.match(html, /Pro · ₦15,000 per month/);
});

test("an active plan shows the saved upgrade quote before continuing to Paystack", async (t) => {
  const periodEnd = new Date(Date.now() + 60_000).toISOString();
  const upgrade = {
    fromPlan: "starter",
    plan: "pro",
    amountKobo: 786_516,
    addedCredits: 1_376.4024375,
    periodEnd,
  };
  const checkout = {
    reference,
    currency: "NGN",
    amountMinor: upgrade.amountKobo,
    authorizationUrl: "https://checkout.paystack.com/test-upgrade",
    upgrade,
  };
  const store = fixture(t, { "/v1/billing/checkout": checkout }, (config) => {
    assert.deepEqual(JSON.parse(config.data), { ...proof, plan: "pro" });
  });
  assert.deepEqual(await store.dispatch(billingApi.endpoints.startCheckout.initiate("pro")).unwrap(),
    checkout);

  setNavigationContext({
    pathname: "/billing",
    searchParams: new URLSearchParams({ plan: "pro" }),
    params: {},
  });
  t.after(() => setNavigationContext(null));

  const destinations = [];
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location: { assign: (url) => destinations.push(url) } },
  });
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else delete globalThis.window;
  });

  const state = [];
  let cursor;
  t.mock.method(React, "useState", (initial) => {
    const index = cursor++;
    if (!(index in state)) state[index] = initial;
    return [state[index], (next) => { state[index] = next; }];
  });
  t.mock.method(React, "useEffect", () => {});
  t.mock.method(appHooks, "useAppStore", () => store);
  t.mock.method(appHooks, "useAppSelector", (select) => select(store.getState()));
  t.mock.method(profileHooks, "useGetProfileQuery", () => ({}));
  t.mock.method(billingApi.endpoints.getBillingPayment, "useQueryState", () => ({}));
  t.mock.method(billingHooks, "useGetBillingSubscriptionQuery", () => ({
    currentData: { ...subscription, status: "active", plan: "starter", periodEnd },
  }));
  const request = t.mock.fn(async () => ({ data: checkout }));
  t.mock.method(billingHooks, "useStartCheckoutMutation", () => [
    request,
    { isLoading: false, reset() {} },
  ]);

  function renderElement() {
    cursor = 0;
    return BillingPage({});
  }
  function find(element, predicate) {
    if (!element || typeof element !== "object") return;
    if (predicate(element)) return element;
    for (const child of [element.props?.children].flat(Infinity)) {
      const match = find(child, predicate);
      if (match) return match;
    }
  }

  const button = find(renderElement(), (node) =>
    node.type === "button" && node.props.children === "Review upgrade to Pro");
  assert.ok(button);
  button.props.onClick();
  await new Promise(setImmediate);
  assert.equal(request.mock.callCount(), 1);
  assert.deepEqual(destinations, []);

  const review = find(renderElement(), (node) => node.type === UpgradeReview);
  assert.ok(review);
  assert.equal(review.props.quote, upgrade);
  const html = renderToStaticMarkup(review);
  assert.match(html, /Pay ₦7,865\.16 today/);
  assert.match(html, /1,376\.4 extra credits/);
  assert.match(html, /Continue to payment/);
  assert.doesNotMatch(html, /Paystack/);
  review.props.onContinue();
  assert.deepEqual(destinations, [checkout.authorizationUrl]);
});

test("workspace billing checkout and Paystack return keep the workspace in scope", async (t) => {
  const reference = topUpReference;
  const workspaceId = "33333333-3333-4333-8333-333333333333";
  const path = "/v1/workspaces/" + workspaceId + "/billing";
  const receipt = { reference, status: "paid", workspaceId };
  const checkout = { currency: "NGN", amountMinor: 100000, reference, authorizationUrl: "https://checkout.paystack.com/test-workspace" };
  const store = fixture(t, {
    [path + "/subscription"]: { ...subscription, status: "active", plan: "pro" },
    [path + "/top-up"]: checkout,
    ["/v1/billing/payments/" + reference]: receipt,
  });
  const endpoints = billingApi.endpoints;
  const plan = store.dispatch(endpoints.getBillingSubscription.initiate({ actor: owner, workspaceId }));
  const payment = store.dispatch(endpoints.getBillingPayment.initiate(reference));
  t.after(() => { plan.unsubscribe(); payment.unsubscribe(); });
  assert.deepEqual(await payment.unwrap(), receipt);
  assert.equal((await plan.unwrap()).plan, "pro");
  assert.deepEqual(await store.dispatch(
    endpoints.startCreditTopUp.initiate({ amountNaira: 1_000, workspaceId }),
  ).unwrap(), checkout);

  setNavigationContext({ pathname: "/billing/return", searchParams: new URLSearchParams({ reference }), params: {} });
  t.after(() => setNavigationContext(null));
  const effects = [];
  const destinations = [];
  t.mock.method(React, "useEffect", (effect) => effects.push(effect));
  const router = { replace: (link) => destinations.push(link) };
  const html = renderToStaticMarkup(React.createElement(AppRouterContext.Provider, { value: router },
    React.createElement(Provider, { store }, React.createElement(BillingPage, { returning: true })),
  ));
  assert.equal(html.split('href="/workspace?workspace=' + workspaceId + '"').length - 1, 2,
    "the header and footer both lead back to the paid workspace");
  assert.ok(html.includes('href="/billing?workspace=' + workspaceId + '"'));
  for (const effect of effects) effect();
  assert.deepEqual(destinations, ["/workspace?workspace=" + workspaceId]);
});

test("USD checkouts use signed prices and reject a changed market or a mismatched charge", async (t) => {
  const region = { currency: "USD", pricingProof: "test-usd-proof" };
  const usd = { currency: "USD", amountMinor: 700, reference, authorizationUrl: "https://checkout.paystack.com/test" };
  const topUp = { ...usd, amountMinor: 300, reference: topUpReference };
  const bodies = [];
  const store = fixture(t, {
    "/v1/billing/checkout": usd,
    "/v1/billing/top-up": topUp,
  }, config => bodies.push(JSON.parse(config.data)), region);
  const { startCheckout, startCreditTopUp } = billingApi.endpoints;
  const start = plan => store.dispatch(startCheckout.initiate({ plan, currency: "USD" })).unwrap();
  assert.deepEqual(await start("starter"), usd);
  assert.deepEqual(await store.dispatch(startCreditTopUp.initiate({ amountUsd: 3 })).unwrap(), topUp);
  assert.deepEqual(bodies, [{ ...region, plan: "starter" }, { ...region, amountUsd: 3 }]);
  await assert.rejects(store.dispatch(startCheckout.initiate("starter")).unwrap());
  assert.equal(bodies.length, 2);
  await assert.rejects(start("business"));
  await assert.rejects(store.dispatch(startCreditTopUp.initiate({ amountUsd: 4 })).unwrap());
});

test("USD top-ups and upgrades show the actual card amount", (t) => {
  const store = fixture(t, {});
  setNavigationContext({ pathname: "/billing", searchParams: new URLSearchParams({ topUp: "1" }), params: {} });
  t.after(() => setNavigationContext(null));
  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(BillingPage, { currency: "USD" })));
  assert.match(html, /Enter at least \$3/);
  assert.match(html, />300 credits</);
  assert.doesNotMatch(html, /₦/);
  const upgrade = renderToStaticMarkup(React.createElement(UpgradeReview, {
    quote: { fromPlan: "starter", plan: "pro", amountUsdCents: 250, addedCredits: 700, periodEnd: date },
  }));
  assert.match(upgrade, /Pay \$2\.50 today/);
});
