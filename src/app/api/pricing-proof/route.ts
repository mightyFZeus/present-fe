import { env } from "cloudflare:workers";
import { pricingProofResponse } from "@/features/pricing/pricingRegion";

export function POST(request: Request) {
  return pricingProofResponse(request, env.PRICING_SIGNING_KEY);
}
