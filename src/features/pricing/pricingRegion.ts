import { headers } from "next/headers";

export type WorkerRequest = Request & { cf?: { country?: string } };

export function workerCountry(request: WorkerRequest) {
  return request.cf?.country ?? "XX";
}

// Cloudflare supplies the country. No precise location or IP is stored.
export function currencyForCountry(country?: string | null) {
  return country?.trim().toUpperCase() === "NG" ? "NGN" : "USD";
}

export async function pricingRegion() {
  return currencyForCountry((await headers()).get("x-klydie-country"));
}

export async function pricingProofResponse(request: WorkerRequest, secret?: string) {
  const headers = { "Cache-Control": "private, no-store" };
  const buyer = request.headers.get("x-klydie-buyer");
  if (!buyer || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(buyer)) {
    return new Response(null, { status: 400, headers });
  }
  if (!secret || secret.length < 32) {
    return new Response(null, { status: 503, headers });
  }
  const currency = currencyForCountry(workerCountry(request));
  const issued = Math.floor(Date.now() / 1000);
  const payload = `klydie-pricing-v1:${buyer}:${currency}:${issued}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  const signature = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
  return Response.json({ currency, pricingProof: `${issued}.${signature}` }, { headers });
}
