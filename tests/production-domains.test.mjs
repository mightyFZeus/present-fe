import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const load = createRequire(import.meta.url);
const { getApiOrigin } = load("../src/lib/api/axiosClient.ts");

test("the shared Worker keeps existing Prezntly sessions on their original API", (t) => {
  const originalApi = process.env.NEXT_PUBLIC_API_BASE_URL;
  const originalWindow = globalThis.window;
  t.after(() => {
    if (originalApi === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
    else process.env.NEXT_PUBLIC_API_BASE_URL = originalApi;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });

  process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.klydie.com";
  delete globalThis.window;
  assert.equal(getApiOrigin(), "https://api.klydie.com");

  for (const origin of ["https://klydie.com", "https://www.klydie.com", "https://prezntly.xyz.example"]) {
    globalThis.window = { location: { origin } };
    assert.equal(getApiOrigin(), "https://api.klydie.com", origin);
  }
  for (const origin of ["https://prezntly.xyz", "https://www.prezntly.xyz"]) {
    globalThis.window = { location: { origin } };
    assert.equal(getApiOrigin(), "https://api.prezntly.xyz", origin);
  }

  process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
  assert.equal(getApiOrigin(), "http://localhost:8080");
  process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.klydie.com/invalid";
  assert.equal(getApiOrigin(), undefined);
});
