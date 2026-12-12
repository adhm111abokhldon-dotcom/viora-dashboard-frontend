import type { DateRange as ApiDateRange, ReportRange } from "@/lib/api";

export type PresetRange = Exclude<ReportRange, "custom">;
export type RangeSelection = ReportRange;

export interface DateWindow {
  from: Date;
  to: Date;
}

export const DATE_PRESETS: readonly PresetRange[] = [
  "today",
  "yesterday",
  "last-7-days",
  "last-30-days",
  "this-month",
  "last-month",
  "max",
];

const MS_PER_DAY = 86_400_000;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** Inclusive day count. Uses UTC so DST shifts can't skew it. */
export function daysInWindow({ from, to }: DateWindow): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / MS_PER_DAY) + 1;
}

/** Local calendar date → "YYYY-MM-DD" (never via toISOString, which shifts to UTC). */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** "YYYY-MM-DD" (or an ISO string) → local midnight. new Date("2026-12-10") would be UTC midnight. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Represent Beirut's calendar day in the browser-local dates used by DayPicker. */
export function beirutToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Beirut", year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(now);
  const part = (key: string) => Number(parts.find((p) => p.type === key)?.value);
  return new Date(part("year"), part("month") - 1, part("day"));
}

export function getPresetWindow(
  preset: PresetRange,
  now: Date = new Date(),
): DateWindow | null {
  const today = beirutToday(now);
  const year = today.getFullYear();
  const month = today.getMonth();

  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const day = addDays(today, -1);
      return { from: day, to: day };
    }
    case "last-7-days":
      return { from: addDays(today, -6), to: today };
    case "last-30-days":
      return { from: addDays(today, -29), to: today };
    case "this-month":
      return { from: new Date(year, month, 1), to: today };
    case "last-month":
      return { from: new Date(year, month - 1, 1), to: new Date(year, month, 0) };
    case "max":
    default:
      return null;
  }
}

/**
 * The period a selection is compared against.
 * Month presets compare against the previous calendar month (Nov 1–10 vs Oct 1–10,
 * all of November vs all of October). Everything else compares against a window of
 * the same length immediately before it.
 */
export function getComparisonWindow(
  selection: RangeSelection,
  window: DateWindow,
): DateWindow {
  if (selection === "this-month" || selection === "last-month") {
    const start = new Date(window.from.getFullYear(), window.from.getMonth() - 1, 1);
    const lastDay = lastDayOfMonth(start.getFullYear(), start.getMonth());
    const endDay =
      selection === "last-month" ? lastDay : Math.min(window.to.getDate(), lastDay);

    return {
      from: start,
      to: new Date(start.getFullYear(), start.getMonth(), endDay),
    };
  }

  const length = daysInWindow(window);
  const to = addDays(window.from, -1);

  return { from: addDays(to, -(length - 1)), to };
}

/**
 * Every bounded range goes to the API as explicit dates, so the server and the
 * comparison logic always agree on which days "last 7 days" means.
 */
export function toApiRange(
  selection: RangeSelection,
  window: DateWindow | null,
): ApiDateRange | null {
  if (selection === "max") return { range: "max" };
  if (!window || window.from > window.to) return null;

  return {
    range: "custom",
    from: toDateKey(window.from),
    to: toDateKey(window.to),
  };
}

export function formatWindow(
  window: { from?: Date; to?: Date } | null | undefined,
  locale: string,
): string | null {
  if (!window?.from || (window.to && window.from > window.to)) return null;

  const formatter = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (!window.to || daysInWindow({ from: window.from, to: window.to }) === 1) {
    return formatter.format(window.from);
  }

  // formatRange collapses shared parts ("Dec 1 – 10, 2026") in the locale's own order.
  return formatter.formatRange(window.from, window.to);
}