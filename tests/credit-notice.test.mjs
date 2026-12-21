import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";

const load = createRequire(import.meta.url);
const { makeStore } = load("../src/store/store.ts");
const { sessionCleared } = load("../src/features/auth/authSlice.ts");
const { CreditNoticeDialog } = load("../src/features/credits/CreditNoticeDialog.tsx");
const { creditBalanceObserved, creditLimitReached, creditNoticeDismissed, creditPreparationsObserved } =
  load("../src/features/credits/creditNoticeSlice.ts");

test("closing the notice suppresses repeat zero balances until credits are restored", () => {
  const { dispatch, getState } = makeStore();
  assert.equal(getState().creditNotice.open, false);
  dispatch(creditBalanceObserved(0));
  assert.equal(getState().creditNotice.open, true);
  dispatch(creditNoticeDismissed());
  dispatch(creditBalanceObserved(0));
  assert.equal(getState().creditNotice.open, false);

  dispatch(creditBalanceObserved(10));
  dispatch(creditBalanceObserved(0));
  assert.equal(getState().creditNotice.open, true);
  dispatch(creditNoticeDismissed());
  dispatch(creditLimitReached());
  assert.equal(getState().creditNotice.open, true);

  dispatch(sessionCleared());
  assert.deepEqual(getState().creditNotice, { open: false, emptyBalance: false, preparing: {} });
});

test("preparation failures prompt once for a tracked upload or a deck seen in progress", () => {
  const { dispatch, getState } = makeStore();
  const creditError = "not enough Prezntly credits";
  dispatch(creditPreparationsObserved([
    { id: "old", status: "failed", error: creditError },
    { id: "queued", status: "queued" },
    { id: "processing", status: "processing" },
  ]));
  assert.equal(getState().creditNotice.open, false);
  dispatch(creditPreparationsObserved([
    { id: "queued", status: "failed", error: "Unable to process PDF" },
    { id: "processing", status: "failed", error: creditError },
  ]));
  assert.equal(getState().creditNotice.open, true);
  assert.deepEqual(getState().creditNotice.preparing, {});
  dispatch(creditNoticeDismissed());
  dispatch(creditPreparationsObserved([{ id: "processing", status: "failed", error: creditError }]));
  assert.equal(getState().creditNotice.open, false);
});

test("the credit notice provides a labeled dialog with a link to pricing", () => {
  const html = renderToStaticMarkup(React.createElement(Provider, { store: makeStore() },
    React.createElement(CreditNoticeDialog),
  ));
  assert.match(html, /<dialog[^>]*aria-labelledby="[^"]+"[^>]*aria-describedby="[^"]+"/);
  assert.match(html, /keep using Klydie/);
  assert.match(html, /<h2[^>]*>Not enough credits<\/h2>/);
  assert.match(html, /<a[^>]*href="\/pricing"[^>]*>View pricing<\/a>/);
  assert.match(html, /<a[^>]*href="\/billing\?topUp=1"[^>]*>Add credits<\/a>/);
  assert.match(html, /<button[^>]*>Close<\/button>/);
});
