import { invalidResponse, isRecord } from "@/lib/api/responseHelpers";
import { api } from "@/store/services/api";
import {
  creditUsageDayCount,
  maxCreditUsageDays,
  millisecondsPerDay,
  parseCreditUsageDate,
  type CreditUsageRange,
} from "./creditUsageDates";

export interface CreditUsageDay {
  date: string;
  liveAudio: number;
  preparation: number;
  aiRequests: number;
}

interface CreditUsage {
  id: string;
  days: CreditUsageDay[] | null;
}

interface CreditUsageQuery {
  owner: string;
  range?: CreditUsageRange;
}

function isCreditUsage(value: unknown, query: CreditUsageQuery, dayCount: number): value is CreditUsage {
  if (!isRecord(value) || value.id !== query.owner) return false;
  if (value.days === null) return true;
  if (!Array.isArray(value.days) || value.days.length !== dayCount) return false;

  let previous: number | undefined;
  for (const [index, day] of value.days.entries()) {
    if (!isRecord(day) || typeof day.date !== "string") return false;
    const timestamp = parseCreditUsageDate(day.date);
    if (timestamp === undefined ||
        (index === 0 && query.range && day.date !== query.range.start) ||
        (previous !== undefined && timestamp !== previous + millisecondsPerDay)) {
      return false;
    }
    const amounts = [day.liveAudio, day.preparation, day.aiRequests];
    if (!amounts.every((amount): amount is number =>
      typeof amount === "number" && Number.isFinite(amount) && amount >= 0) ||
        !Number.isFinite(amounts.reduce((sum, amount) => sum + amount, 0))) {
      return false;
    }
    previous = timestamp;
  }
  return true;
}

export const creditUsageApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCreditUsage: build.query<CreditUsage, CreditUsageQuery>({
      async queryFn(query, _api, _options, baseQuery) {
        const days = query.range ? creditUsageDayCount(query.range) : 7;
        if (!days || days > maxCreditUsageDays) {
          return { error: { status: 400, message: `Choose a date range of up to ${maxCreditUsageDays} days.` } };
        }
        const params = query.range ? `?${new URLSearchParams({
          start: query.range.start,
          end: query.range.end,
        })}` : "";
        const result = await baseQuery({ url: `/v1/users/me/credit-usage${params}` });
        if (result.error) return { error: result.error };
        if (!isCreditUsage(result.data, query, days)) return { error: invalidResponse() };
        return { data: result.data };
      },
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetCreditUsageQuery } = creditUsageApi;
