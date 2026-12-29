import { NextResponse } from "next/server";
import { workerCountry, type WorkerRequest } from "@/features/pricing/pricingRegion";

// Replace browser-supplied country hints before rendering either price list.
export function proxy(request: WorkerRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-klydie-country", workerCountry(request));
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/pricing", "/billing"] };
