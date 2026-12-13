// src/utils/periodBuckets.ts
// Week / month bucketing for the period bar charts (see components/charts/PeriodBars.tsx).
// Ported from the Diagnosica internal dashboard (caseflow/internal-dashboard/src/period-core.ts).

export type Grain = 'week' | 'month';

export interface Periods {
  /** Bucket keys: "YYYY-MM-DD" (Monday) for weeks, "YYYY-MM" for months. Oldest first. */
  keys: string[];
  /** Axis labels: "7 Dec" for weeks, "Dec '26" for months. */
  labels: string[];
  /** True for the period still in progress, and for a first period the range only part-covers. */
  partial: boolean[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Start (local midnight) of the period containing `date`. Weeks start on Monday. */
export const periodStart = (date: Date, grain: Grain): Date => {
  if (grain === 'month') return new Date(date.getFullYear(), date.getMonth(), 1);
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

const nextPeriod = (start: Date, grain: Grain): Date =>
  grain === 'month'
    ? new Date(start.getFullYear(), start.getMonth() + 1, 1)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);

export const periodKey = (date: Date, grain: Grain): string => {
  const s = periodStart(date, grain);
  return grain === 'month' ? `${s.getFullYear()}-${pad(s.getMonth() + 1)}` : dayKey(s);
};

const periodLabel = (start: Date, grain: Grain): string =>
  grain === 'month'
    ? `${MONTHS[start.getMonth()]} '${String(start.getFullYear()).slice(2)}`
    : `${start.getDate()} ${MONTHS[start.getMonth()]}`;

/** Parse a stored date: Date, ISO string or plain "YYYY-MM-DD" (read as local, not UTC). */
export const toDate = (v: Date | string | null | undefined): Date | null => {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(v);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * Every period from `from` to `to` (inclusive, gap-filled). `from` defaults to
 * the earliest date passed in `dates`. Returns null when there is nothing to show.
 */
export const buildPeriods = (
  grain: Grain,
  opts: { from?: Date | null; to?: Date; dates?: (Date | null)[] } = {},
): Periods | null => {
  const to = opts.to ?? new Date();
  let from = opts.from ?? null;
  if (!from && opts.dates) {
    for (const d of opts.dates) if (d && (!from || d < from)) from = d;
  }
  if (!from) return null;
  const rangeStartsMidPeriod = !!opts.from && periodStart(from, grain).getTime() !== new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const lastStart = periodStart(to, grain);
  const keys: string[] = [];
  const labels: string[] = [];
  const partial: boolean[] = [];
  for (let s = periodStart(from, grain); s <= lastStart; s = nextPeriod(s, grain)) {
    keys.push(periodKey(s, grain));
    labels.push(periodLabel(s, grain));
    partial.push(false);
  }
  if (!keys.length) return null;
  // The running period is unfinished; the first one is part-covered when the range starts inside it.
  if (periodStart(new Date(), grain).getTime() === lastStart.getTime()) partial[partial.length - 1] = true;
  if (rangeStartsMidPeriod) partial[0] = true;
  return { keys, labels, partial };
};

/** Sum dated values into the given periods. Dates outside the periods are ignored. */
export const sumInto = (
  periods: Periods,
  grain: Grain,
  items: { date: Date | null; value?: number }[],
): number[] => {
  const index = new Map(periods.keys.map((k, i) => [k, i]));
  const out = periods.keys.map(() => 0);
  items.forEach(({ date, value = 1 }) => {
    if (!date) return;
    const i = index.get(periodKey(date, grain));
    if (i !== undefined) out[i] += value;
  });
  return out;
};

/** " · +25% vs prev week" style note for tooltips. */
export const changeNote = (data: (number | null)[], i: number, grain: Grain): string => {
  const cur = data[i];
  const prev = i > 0 ? data[i - 1] : null;
  if (cur == null || prev == null) return '';
  const unit = grain === 'week' ? 'prev week' : 'prev month';
  if (prev === 0) return cur === 0 ? ` · flat vs ${unit}` : ` · up from 0 ${unit}`;
  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  return ` · ${pct > 0 ? '+' : ''}${pct.toFixed(0)}% vs ${unit}`;
};
