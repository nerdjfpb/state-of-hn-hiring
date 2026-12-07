/**
 * The shapes of a two-year figure, and the change between the two years.
 *
 * These are kept apart from years.ts on purpose. years.ts reads the saved
 * metric files (several megabytes), so anything that imports it carries them
 * along. The parts in components/tally only need these few lines, and some of
 * them run in the browser (the skill gap page), where the files must not go.
 */

export interface YearPair {
  now: string; // "2026"
  before: string; // "2025"
}

/** One figure for each of the two years. */
export interface YearFigure {
  now: number | null;
  before: number | null;
}

/** Twelve values for each year, January first. A month that is not in the data is null. */
export interface YearSeries {
  now: (number | null)[];
  before: (number | null)[];
}

/** A share as it is printed: with one decimal place. */
export const shown = (value: number | null): number | null => (value === null ? null : Number(value.toFixed(1)));

/**
 * The change between two shares, in percentage points, as a reader works it
 * out: from the two numbers as they are printed. 51.44% and 52.04% are printed
 * "51.4%" and "52.0%", so the change is 0.6 points, not the 0.7 that the
 * unrounded numbers give. 28.34% and 28.26% are both "28.3%": no change.
 * Null when one of the two is missing.
 */
export function pointsBetween(now: number | null, before: number | null): number | null {
  const [a, b] = [shown(now), shown(before)];
  return a === null || b === null ? null : Number((a - b).toFixed(1));
}

/** A dollar amount as it is printed: in whole thousands ("$179K"). */
export const shownUsd = (value: number): number => Math.round(value / 1000) * 1000;

/**
 * The change between two dollar amounts in percent, from the two amounts as
 * they are printed. $178,600 and $185,000 are printed "$179K" and "$185K", so
 * the change is 3.4%, not the 3.6% of the unrounded amounts. The same rule as
 * `pointsBetween`: a reader checks a chip against the numbers beside it.
 */
export function payChange(now: number | null, before: number | null): number | null {
  return now === null || before === null ? null : changePercent(shownUsd(now), shownUsd(before));
}

/** The change from `before` to `now` in percent; null when there is nothing to compare with. */
export function changePercent(now: number, before: number): number | null {
  return before > 0 ? (100 * (now - before)) / before : null;
}
