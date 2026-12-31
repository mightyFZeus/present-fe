import { NextResponse } from "next/server";
import { workerCountry, type WorkerRequest } from "@/features/pricing/pricingRegion";

export function proxy(request: WorkerRequest) {
  const url = new URL(request.url);
  if (url.hostname === "www.klydie.com") {
    const destination = new URL("https://klydie.com");
    destination.pathname = url.pathname;
    destination.search = url.search;
    return NextResponse.redirect(destination, 308);
  }

  // Replace browser-supplied country hints before rendering either price list.
  const headers = new Headers(request.headers);
  headers.set("x-klydie-country", workerCountry(request));
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/pricing",
    "/billing",
    {
      source: "/:path*",
      has: [{ type: "host", value: "www\\.klydie\\.com" }],
    },
  ],
};
