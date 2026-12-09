export interface CreditUsageRange {
  start: string;
  end: string;
}

export const maxCreditUsageDays = 31;
export const millisecondsPerDay = 86_400_000;

export function parseCreditUsageDate(value: string): number | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value) {
    return timestamp;
  }
}

export function creditUsageDayCount(range: CreditUsageRange) {
  const start = parseCreditUsageDate(range.start);
  const end = parseCreditUsageDate(range.end);
  if (start === undefined || end === undefined || end < start) return;
  return (end - start) / millisecondsPerDay + 1;
}

export function recentCreditUsageRange(today: Date): CreditUsageRange {
  return {
    start: new Date(today.getTime() - 6 * millisecondsPerDay).toISOString().slice(0, 10),
    end: today.toISOString().slice(0, 10),
  };
}
