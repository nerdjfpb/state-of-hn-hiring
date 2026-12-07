/**
 * Numbers as text, and the round numbers of an axis. One place, so a figure
 * reads the same in a chart, its tooltip and its table.
 */

export type NumberKind =
  | "count" // 1,284
  | "percent" // 24.8%
  | "usd" // $180K
  | "signed_percent" // +12.5%, for growth
  | "points" // +1.4 pts, for a change between two percentages
  | "ratio"; // 2.19, for one number divided by another. Two decimals: two years of it differ in the second

export function formatValue(value: number | null | undefined, kind: NumberKind): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "–";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  switch (kind) {
    case "count":
      return Math.round(value).toLocaleString("en-US");
    case "percent":
      return `${value.toFixed(Math.abs(value) >= 100 ? 0 : 1)}%`;
    case "usd":
      return `$${Math.round(value / 1000).toLocaleString("en-US")}K`;
    case "signed_percent":
      return `${sign}${Math.abs(value).toFixed(Math.abs(value) >= 100 ? 0 : 1)}%`;
    case "points":
      return `${sign}${Math.abs(value).toFixed(1)} pts`;
    case "ratio":
      return value.toFixed(2);
  }
}

/** An axis label: shorter than the value in a tooltip, because the tick only has to be read at a glance. */
export function formatTick(value: number, kind: NumberKind): string {
  if (kind === "percent" || kind === "signed_percent") return `${value}%`;
  if (kind === "usd") return value === 0 ? "$0" : `$${Math.round(value / 1000)}K`;
  return value.toLocaleString("en-US");
}

/** A share in percent, or null when there is nothing to take a share of. */
export function share(part: number, whole: number): number | null {
  return whole > 0 ? (100 * part) / whole : null;
}

/**
 * Round axis ticks from zero up to the first round number at or above `highest`.
 * Example: 394 gives 0, 100, 200, 300, 400.
 */
export function niceTicks(highest: number, wanted = 4): number[] {
  if (!(highest > 0)) return [0, 1];
  const rough = highest / wanted;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough) ?? 10 * power;
  const ticks: number[] = [];
  for (let tick = 0; tick < highest + step - 1e-9; tick += step) ticks.push(Number(tick.toPrecision(12)));
  return ticks;
}

/** Round ticks between a lowest and a highest value, for a scale that does not start at zero. */
export function niceRange(lowest: number, highest: number, wanted = 4): number[] {
  if (!(highest > lowest)) return [lowest, lowest + 1];
  const rough = (highest - lowest) / wanted;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough) ?? 10 * power;
  const first = Math.floor(lowest / step) * step;
  const ticks: number[] = [];
  for (let tick = first; tick < highest + step - 1e-9; tick += step) ticks.push(Number(tick.toPrecision(12)));
  return ticks;
}
