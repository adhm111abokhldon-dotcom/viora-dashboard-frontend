/** API money/count fields can arrive as strings (decimals) or be missing. */
export function toMetric(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export type Trend = "up" | "down" | "flat";

export interface Change {
  /** 0.124 = +12.4% */
  ratio: number;
  trend: Trend;
}

/** Below 0.05% reads as "no change" instead of a green "+0.0%". */
const FLAT_THRESHOLD = 0.0005;

export function getChange(
  current: number | undefined,
  previous: number | undefined,
): Change | null {
  if (current === undefined || previous === undefined || previous === 0) {
    return null;
  }

  const ratio = (current - previous) / Math.abs(previous);
  const trend: Trend =
    Math.abs(ratio) < FLAT_THRESHOLD ? "flat" : ratio > 0 ? "up" : "down";

  return { ratio, trend };
}
