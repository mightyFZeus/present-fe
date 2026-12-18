"use client";

import { RefreshCw } from "lucide-react";
import { useId, useState, type FormEvent } from "react";

import { useGetCreditUsageQuery, type CreditUsageDay } from "./creditUsageApi";
import {
  creditUsageDayCount,
  maxCreditUsageDays,
  millisecondsPerDay,
  recentCreditUsageRange,
  type CreditUsageRange,
} from "./creditUsageDates";
import "./creditUsage.css";

const categories = [
  { key: "liveAudio", label: "Live audio" },
  { key: "preparation", label: "Document prep" },
  { key: "aiRequests", label: "Standalone AI" },
] as const;

const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const axisAmount = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat(undefined, {
  weekday: "long", month: "short", day: "numeric", timeZone: "UTC",
});

const periodLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

function displayAmount(value: number) {
  return value > 0 && value < 0.01 ? `< ${amount.format(0.01)}` : amount.format(value);
}

function usageLabel(value: number) {
  return `${displayAmount(value)} ${value === 1 ? "credit" : "credits"} used`;
}

function total(day: CreditUsageDay) {
  return day.liveAudio + day.preparation + day.aiRequests;
}

function usageScale(peak: number) {
  const step = Math.max(1, 10 ** Math.floor(Math.log10(peak)));
  return Math.ceil(peak / step) * step;
}

function emptyUsageDays(range: CreditUsageRange) {
  const start = Date.parse(`${range.start}T00:00:00Z`);
  return Array.from({ length: creditUsageDayCount(range) ?? 0 }, (_, index) => ({
    date: new Date(start + index * millisecondsPerDay).toISOString().slice(0, 10),
    liveAudio: 0,
    preparation: 0,
    aiRequests: 0,
  }));
}

function UsageBars({ days, peak, trackingAvailable }: {
  days: CreditUsageDay[];
  peak: number;
  trackingAvailable: boolean;
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const latestDayWithUsage = days.reduce(
    (latest, day) => total(day) > 0 ? day : latest,
    days[days.length - 1],
  );
  const selected = days.find((day) => day.date === selectedDate) ?? latestDayWithUsage;
  const chosen = new Date(`${selected.date}T00:00:00Z`);
  const scale = usageScale(Math.max(1, peak));
  const dense = days.length > 7;

  return <>
    <div className="credit-usage-plot">
      <div className="credit-usage-axis" aria-hidden="true">
        {trackingAvailable && <>
          <span>{axisAmount.format(scale)}</span>
          <span>{axisAmount.format(scale / 2)}</span>
          <span>0</span>
        </>}
      </div>
      <div className="credit-usage-scroll">
        <div className="credit-usage-graph" style={{ minWidth: days.length * 32 }}>
          <div className="credit-usage-lines" aria-hidden="true"><span /><span /><span /></div>
          <ol className="credit-usage-days" aria-label="Daily credits used">
            {days.map((day) => {
              const date = new Date(`${day.date}T00:00:00Z`);
              const used = total(day);
              return <li key={day.date}>
                <button
                  type="button"
                  className="credit-usage-day"
                  aria-label={trackingAvailable
                    ? `${dateLabel.format(date)}, ${usageLabel(used)}`
                    : dateLabel.format(date)}
                  aria-pressed={trackingAvailable ? selected.date === day.date : undefined}
                  disabled={!trackingAvailable}
                  onClick={() => setSelectedDate(day.date)}
                >
                  <span className="credit-usage-slot" aria-hidden="true">
                    {used > 0 && <span className="credit-usage-stack" style={{ height: `${used / scale * 100}%` }}>
                      {categories.map(({ key }) => day[key] > 0 && <span
                        key={key}
                        data-usage-kind={key}
                        style={{ height: `${day[key] / used * 100}%` }}
                      />)}
                    </span>}
                  </span>
                  <time dateTime={day.date} aria-hidden="true">
                    {!dense && <span>{weekday.format(date)}</span>}<span>{date.getUTCDate()}</span>
                  </time>
                </button>
              </li>;
            })}
          </ol>
        </div>
      </div>
    </div>
    {trackingAvailable && <div className="credit-usage-breakdown" aria-live="polite">
      <h3>{dateLabel.format(chosen)} <span>{usageLabel(total(selected))}</span></h3>
      <dl>
        {categories.map(({ key, label }) => <div key={key}>
          <dt><span className="credit-usage-key" data-usage-kind={key} aria-hidden="true" />{label}</dt>
          <dd>{displayAmount(selected[key])}</dd>
        </div>)}
      </dl>
    </div>}
  </>;
}

export function CreditUsageChart({ owner }: { owner: string }) {
  const [draft, setDraft] = useState(() => recentCreditUsageRange(new Date()));
  const [range, setRange] = useState<CreditUsageRange>();
  const [error, setError] = useState("");
  const filterHelp = useId();
  const today = new Date().toISOString().slice(0, 10);
  const { currentData, isError, isFetching, refetch } = useGetCreditUsageQuery({ owner, range }, {
    refetchOnMountOrArgChange: true,
  });
  const trackingUnavailable = currentData?.days === null;
  const days = trackingUnavailable
    ? emptyUsageDays(range ?? recentCreditUsageRange(new Date()))
    : currentData?.days;
  const peak = days ? Math.max(...days.map(total)) : 0;
  const period = range ? periodLabel.formatRange(
    new Date(`${range.start}T00:00:00Z`),
    new Date(`${range.end}T00:00:00Z`),
  ) : "Last 7 days";

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const length = creditUsageDayCount(draft);
    if (length === undefined || draft.end > today) {
      setError("Choose a start and end date in order, through today in UTC.");
      return;
    }
    if (length > maxCreditUsageDays) {
      setError(`Choose a range of up to ${maxCreditUsageDays} days.`);
      return;
    }
    setError("");
    if (range?.start === draft.start && range.end === draft.end) {
      void refetch();
    } else {
      setRange(draft);
    }
  }

  function resetRange() {
    setDraft(recentCreditUsageRange(new Date()));
    setRange(undefined);
    setError("");
  }

  return <section className="credit-usage" aria-labelledby="credit-usage-title">
    <div className="credit-usage-heading">
      <div>
        <h2 id="credit-usage-title">Credit usage</h2>
        <p>{period} · UTC</p>
        <p>Live audio credits cover slide matching.</p>
      </div>
      <button
        type="button"
        className="icon-button"
        aria-label="Refresh credit usage"
        title="Refresh credit usage"
        disabled={isFetching}
        onClick={() => void refetch()}
      ><RefreshCw size={16} aria-hidden="true" /></button>
    </div>
    <form className="credit-usage-filter" aria-label="Filter credit usage by date" onSubmit={applyRange} noValidate>
      <label>
        Start date
        <input
          type="date"
          name="start"
          value={draft.start}
          max={today}
          required
          aria-describedby={error ? filterHelp : undefined}
          onChange={(event) => {
            setDraft({ ...draft, start: event.target.value });
            setError("");
          }}
        />
      </label>
      <label>
        End date
        <input
          type="date"
          name="end"
          value={draft.end}
          max={today}
          required
          aria-describedby={error ? filterHelp : undefined}
          onChange={(event) => {
            setDraft({ ...draft, end: event.target.value });
            setError("");
          }}
        />
      </label>
      <button className="button primary" type="submit">Apply</button>
      {range && <button className="button secondary" type="button" onClick={resetRange}>Last 7 days</button>}
    </form>
    {error && <p className="credit-usage-error" id={filterHelp} role="alert">{error}</p>}
    {isError ? <p className="credit-usage-error" role="alert">We could not load your credit usage.</p> :
      !days ? <p className="credit-usage-message" role="status">Loading credit usage…</p> : <>
        {trackingUnavailable && <p className="credit-usage-message" role="status">
          Credit tracking is unavailable for this account.
        </p>}
        <UsageBars
          key={days[0].date + ":" + days.length}
          days={days}
          peak={peak}
          trackingAvailable={!trackingUnavailable}
        />
      </>}
  </section>;
}
