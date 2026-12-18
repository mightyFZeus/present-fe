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
const { creditUsageApi } = load("../src/features/credits/creditUsageApi.ts");
const { creditUsageDayCount } = load("../src/features/credits/creditUsageDates.ts");
load.extensions[".css"] = () => {};
const { CreditUsageChart } = load("../src/features/credits/CreditUsageChart.tsx");

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const date = "2026-12-01T08:00:00Z";

function zeroWeek() {
  return Array.from({ length: 7 }, (_, index) => ({
    date: `2026-12-0${index + 1}`,
    liveAudio: 0,
    preparation: 0,
    aiRequests: 0,
  }));
}

function fixture(t, usage, range) {
  const query = range ? `?start=${range.start}&end=${range.end}` : "";
  const client = axios.create({ adapter: async (config) => {
    assert.equal(config.url, "/v1/users/me/credit-usage" + query);
    assert.equal(config.method, "get");
    assert.equal(config.headers.get("Authorization"), "Bearer example-token");
    return {
      config,
      status: 200,
      data: { data: usage() },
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
    user: { id: owner, firstName: "Ayo", lastName: "Ola", createdAt: date, updatedAt: date },
  }));
  t.after(() => store.dispatch(sessionCleared()));
  const request = store.dispatch(creditUsageApi.endpoints.getCreditUsage.initiate({ owner, range }));
  t.after(() => request.unsubscribe());
  return { store, request };
}

test("the chart reads the authenticated account and refreshes settled usage", async (t) => {
  const active = zeroWeek();
  active[1].liveAudio = 2.25;
  active[1].preparation = 4;
  active[1].aiRequests = 2;
  const reports = [active, zeroWeek(), null];
  const { store, request } = fixture(t, () => ({ id: owner, days: reports.shift() }));
  assert.deepEqual((await request.unwrap()).days, active);
  assert.deepEqual((await request.refetch().unwrap()).days, zeroWeek());
  assert.equal((await request.refetch().unwrap()).days, null);
  store.dispatch(sessionCleared());
  assert.equal(creditUsageApi.endpoints.getCreditUsage.select({ owner })(store.getState()).data, undefined);
});

test("the chart rejects another owner or invalid UTC ledger buckets", async (t) => {
  const badDate = zeroWeek();
  badDate[0].date = "2026-11-31";
  const repeat = zeroWeek();
  repeat[1].date = repeat[0].date;
  const negative = zeroWeek();
  negative[0].preparation = -1;
  const overflow = zeroWeek();
  overflow[0].preparation = Number.MAX_VALUE;
  overflow[0].liveAudio = Number.MAX_VALUE;

  for (const [name, payload] of [
    ["other owner", { id: other, days: zeroWeek() }],
    ["impossible date", { id: owner, days: badDate }],
    ["duplicate date", { id: owner, days: repeat }],
    ["negative credits", { id: owner, days: negative }],
    ["overlarge total", { id: owner, days: overflow }],
    ["incomplete week", { id: owner, days: zeroWeek().slice(0, 6) }],
  ]) {
    await t.test(name, async (t) => {
      const { request } = fixture(t, () => payload);
      await assert.rejects(request.unwrap(), { status: "INVALID_RESPONSE" });
    });
  }
});

test("a zero-usage week shows the graph and keyboard-accessible dates without bars", async (t) => {
  const { store, request } = fixture(t, () => ({ id: owner, days: zeroWeek() }));
  await request.unwrap();
  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(CreditUsageChart, { owner }),
  ));
  assert.match(html, /Last 7 days/);
  assert.match(html, /Start date<input[^>]*type="date"[^>]*name="start"/);
  assert.match(html, /End date<input[^>]*type="date"[^>]*name="end"/);
  assert.match(html, /<button[^>]*type="submit"[^>]*>Apply<\/button>/);
  assert.match(html, /class="credit-usage-axis"/);
  assert.match(html, /class="credit-usage-lines"/);
  assert.equal([...html.matchAll(/aria-label="[^"]*0 credits used"/g)].length, 7);
  assert.doesNotMatch(html, /class="credit-usage-stack"|NaN|Infinity/);
});

test("an account without credit tracking still shows a blank chart", async (t) => {
  const { store, request } = fixture(t, () => ({ id: owner, days: null }));
  await request.unwrap();
  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(CreditUsageChart, { owner }),
  ));
  assert.match(html, /class="credit-usage-lines"/);
  assert.equal([...html.matchAll(/<time dateTime="[^"]+"/gi)].length, 7);
  assert.match(html, /Credit tracking is unavailable for this account/);
  assert.doesNotMatch(html, /class="credit-usage-stack"|class="credit-usage-breakdown"/);
});

test("the breakdown selects the latest day with usage when newer days are empty", async (t) => {
  const days = zeroWeek();
  days[1].liveAudio = 1;
  days[5].liveAudio = 65;
  const { store, request } = fixture(t, () => ({ id: owner, days }));
  await request.unwrap();

  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(CreditUsageChart, { owner }),
  ));
  assert.match(html, /aria-label="[^"]*1 credit used"/);
  assert.match(html, /aria-label="[^"]*65 credits used" aria-pressed="true"/);
  const breakdown = html.slice(html.indexOf('class="credit-usage-breakdown"'));
  assert.match(breakdown, /65 credits used/);
  assert.match(breakdown, /Live audio<\/dt><dd>65<\/dd>/);
});

test("a custom query accepts a single historical day", async (t) => {
  const day = { ...zeroWeek()[0], date: "2025-10-01", liveAudio: 3 };
  const range = { start: day.date, end: day.date };
  const { request } = fixture(t, () => ({ id: owner, days: [day] }), range);
  assert.deepEqual((await request.unwrap()).days, [day]);
});

test("a custom seven-day request rejects seven days from a different range", async (t) => {
  const range = { start: "2025-10-01", end: "2025-10-07" };
  const { request } = fixture(t, () => ({ id: owner, days: zeroWeek() }), range);
  await assert.rejects(request.unwrap(), { status: "INVALID_RESPONSE" });
});

test("date range math uses inclusive UTC dates and rejects impossible dates", () => {
  assert.equal(creditUsageDayCount({ start: "2024-02-28", end: "2024-03-01" }), 3);
  assert.equal(creditUsageDayCount({ start: "2026-02-29", end: "2026-03-01" }), undefined);
  assert.equal(creditUsageDayCount({ start: "2026-06-01", end: "2026-05-31" }), undefined);
});
