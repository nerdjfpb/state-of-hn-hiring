/**
 * This year against last year, worked out from the saved monthly rows.
 *
 * The site's main question is "how did this year go against last year?", so
 * these helpers turn a monthly metric into twelve values for each of the two
 * years, and into one figure per year.
 *
 * Every month in the data counts as it stands. While the newest thread is
 * still open, the words beside a year's total say so ("so far", "up to 7 Dec");
 * the numbers and the bars are not changed.
 *
 * Nothing here is typed in by hand: a headline with a number in it is computed
 * from the same rows the chart draws, for the active filters.
 */
import { key } from "./emphasis";
import { changePercent, payChange, pointsBetween, type YearFigure, type YearPair, type YearSeries } from "./figures";
import { metricIndex, metrics, type MetricId } from "../metrics/files";
import { sliceMetric, type MetricIndex } from "../metrics/metric";
import { num, text, type Row } from "./data";
import { MONTH_NAMES, ROLE_FAMILY_LABELS, SCOPE_LABELS, type Filters } from "./filters";

// The shapes and the percent change live in figures.ts, which reads no file; they are passed on here.
export { changePercent, payChange, pointsBetween, type YearFigure, type YearPair, type YearSeries };

/** The two years the site compares: the year of the newest month in the data, and the one before it. */
export function yearPair(index: MetricIndex = metricIndex): YearPair {
  const newest = index.months[index.months.length - 1].month.slice(0, 4);
  return { now: newest, before: String(Number(newest) - 1) };
}

/** The newest month of the data while its thread is still taking posts. */
export interface OpenMonth {
  /** Its place in the year: 0 for January. */
  position: number;
  /** "Dec" */
  name: string;
  /** The day the posts were read: "7 Dec". */
  readUpTo: string;
}

/** The newest month while its thread is open (a thread closes after 14 days); null once it has closed. */
export function openMonth(index: MetricIndex = metricIndex): OpenMonth | null {
  const newest = index.months[index.months.length - 1];
  if (newest.complete) return null;
  const position = Number(newest.month.slice(5, 7)) - 1;
  const readUpTo = new Date(index.posts_ingested_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return { position, name: MONTH_NAMES[position], readUpTo };
}

/** What a card of year totals compares: "2026 against 2025.", or with an open month "2026 up to 7 Dec, against all of 2025." */
export function yearsLine(index: MetricIndex = metricIndex): string {
  const years = yearPair(index);
  const open = openMonth(index);
  return open ? `${years.now} up to ${open.readUpTo}, against all of ${years.before}.` : `${years.now} against ${years.before}.`;
}

/** " so far" while the newest thread is open, for the words after this year's total; "" once it has closed. */
export const soFar = (index: MetricIndex = metricIndex): string => (openMonth(index) ? " so far" : "");

const monthKey = (year: string, position: number) => `${year}-${String(position + 1).padStart(2, "0")}`;

/** The rows of a monthly metric for the active role and work mode, by month. The time range is not used: the page always shows whole years. */
function byMonth(id: MetricId, filters: Filters): Map<string, Row> {
  return new Map(sliceMetric(metrics[id], { role_family: filters.role_family, scope: filters.scope }).map((row) => [text(row.month), row]));
}

/**
 * One number per month for each of the two years. `pick` names a column or
 * works a value out from a row. A month with no row had nothing for these
 * filters, so it counts as zero.
 */
export function yearSeries(id: MetricId, filters: Filters, pick: string | ((row: Row) => number), index: MetricIndex = metricIndex): YearSeries {
  const rows = byMonth(id, filters);
  const known = new Set(index.months.map((entry) => entry.month));
  const value = (row: Row | undefined) => (row ? (typeof pick === "string" ? num(row[pick]) : pick(row)) : 0);
  const year = (name: string) => Array.from({ length: 12 }, (_, position) => (known.has(monthKey(name, position)) ? value(rows.get(monthKey(name, position))) : null));
  const years = yearPair(index);
  return { now: year(years.now), before: year(years.before) };
}

/** The sum of the months that are in the data. */
export const total = (values: (number | null)[]): number => values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

/** A share of a whole year for each of the two years, in percent, with the share of each month. */
export interface YearShare extends YearFigure {
  /** The change in percentage points, between the two shares as they are printed (see pointsBetween). */
  points: number | null;
  monthly: YearSeries;
  /** What the shares are taken of, per year: 6,994 roles. */
  of: { now: number; before: number };
}

const percent = (part: number, whole: number): number | null => (whole > 0 ? (100 * part) / whole : null);

/**
 * part / whole for each year and each month, from one monthly metric.
 * Each is a column, or a sum worked out from a row: the roles that name a
 * level are `roles` less `not_stated`.
 */
export function yearShare(id: MetricId, filters: Filters, part: string | ((row: Row) => number), whole: string | ((row: Row) => number)): YearShare {
  const parts = yearSeries(id, filters, part);
  const wholes = yearSeries(id, filters, whole);
  const monthly = (side: "now" | "before") => parts[side].map((value, position) => (value === null ? null : percent(value, wholes[side][position] ?? 0)));
  const now = percent(total(parts.now), total(wholes.now));
  const before = percent(total(parts.before), total(wholes.before));
  return { now, before, points: pointsBetween(now, before), monthly: { now: monthly("now"), before: monthly("before") }, of: { now: total(wholes.now), before: total(wholes.before) } };
}

/** Under this many job posts in the earlier year, a percentage is noise and the headline stays plain. */
const ENOUGH_POSTS = 20;

/** "Backend hiring" for a chosen role, "Hiring on Hacker News" for all roles. `short` leaves the place out, for a card title: "Hiring". */
export function hiringSubject(filters: Filters, short = false): string {
  if (filters.role_family === "all") return short ? "Hiring" : "Hiring on Hacker\u00a0News";
  if (filters.role_family === "other") return "Hiring for other roles";
  return `${ROLE_FAMILY_LABELS[filters.role_family]} hiring`;
}

/**
 * The headline of the overview: "Hiring on Hacker News fell {20%} in 2026".
 * The braces mark the key figure (see emphasis.ts); a page draws it in orange.
 * A change under 3% either way reads "held steady"; with too few posts to
 * compare, the headline names the years and makes no claim.
 */
export function hiringHeadline(filters: Filters): string {
  const years = yearPair();
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const before = total(posts.before);
  const change = changePercent(total(posts.now), before);
  if (change === null || before < ENOUGH_POSTS) return `${hiringSubject(filters)}, ${years.now} against ${years.before}`;
  if (Math.abs(change) < 3) return `${hiringSubject(filters)} ${key("held steady")} in ${years.now}`;
  return `${hiringSubject(filters)} ${change < 0 ? "fell" : "rose"} ${key(`${Math.round(Math.abs(change))}%`)} in ${years.now}`;
}

/** The active role and work mode in words, or "" when nothing is chosen: "Backend roles, remote worldwide". */
export function filterWords(filters: Filters): string {
  const parts: string[] = [];
  if (filters.role_family !== "all") parts.push(filters.role_family === "other" ? "Other roles" : `${ROLE_FAMILY_LABELS[filters.role_family]} roles`);
  if (filters.scope !== "all") parts.push(parts.length > 0 ? SCOPE_LABELS[filters.scope].toLowerCase() : SCOPE_LABELS[filters.scope]);
  return parts.join(", ");
}

/** The median yearly pay of a year, for the active role and work mode, with how many roles it is the median of. */
export function medianPay(filters: Filters, year: string): { median: number | null; roles: number } {
  const row = sliceMetric(metrics["salary-by-role-family"], { scope: filters.scope, period: year }).find((entry) => entry.role_family === filters.role_family);
  return { median: typeof row?.median_usd === "number" ? row.median_usd : null, roles: num(row?.roles_with_pay) };
}

/** The mean of the months that are in the data; null when there are none. */
export function monthlyAverage(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length > 0 ? total(known) / known.length : null;
}

/** The change in points between the two years of a share, as printed; null when one of the two is missing. */
export const pointsOf = (figure: YearFigure): number | null => pointsBetween(figure.now, figure.before);

/**
 * A change between the two years as a headline: "Median stated pay rose 4% in 2026".
 * A change under 3% either way reads "held steady". With nothing to compare,
 * the headline is `fallback` and makes no claim.
 */
export function changeHeadline(subject: string, figure: YearFigure, fallback: string): string {
  const years = yearPair();
  const change = figure.now !== null && figure.before !== null ? changePercent(figure.now, figure.before) : null;
  if (change === null) return fallback;
  if (Math.abs(change) < 3) return `${subject} ${key("held steady")} in ${years.now}`;
  return `${subject} ${change < 0 ? "fell" : "rose"} ${key(`${Math.round(Math.abs(change))}%`)} in ${years.now}`;
}

/**
 * A share in the two years as a headline: "39% of roles could be worked
 * remotely in 2026, down from 44%". A move of under one point reads "about
 * the same as in 2025", so rounding never turns 51.3 and 52.0 into a fall.
 * `of` is what the shares are taken of in each year; under 20 in either year
 * the headline is `fallback`.
 */
export function shareHeadline(figure: YearFigure & { of?: { now: number; before: number } }, what: string, fallback: string): string {
  const years = yearPair();
  if (figure.now === null || figure.before === null) return fallback;
  if (figure.of && Math.min(figure.of.now, figure.of.before) < ENOUGH_POSTS) return fallback;
  const [now, before] = [Math.round(figure.now), Math.round(figure.before)];
  const against = Math.abs(figure.now - figure.before) < 1 || now === before ? `about the same as in ${years.before}` : `${now > before ? "up" : "down"} from ${before}%`;
  return `${key(`${now}%`)} of ${what} in ${years.now}, ${against}`;
}

/**
 * The rows of a ranking metric for each of the two years. A ranking (the top
 * cities, pay by level) is saved once for each year, in its "period" column.
 */
export function yearRows(id: MetricId, filters: Filters): { now: Row[]; before: Row[] } {
  const years = yearPair();
  const of = (year: string) => sliceMetric(metrics[id], { role_family: filters.role_family, scope: filters.scope, period: year });
  return { now: of(years.now), before: of(years.before) };
}

export interface RankedRow extends YearFigure {
  key: string;
  /** This year's row, for the other columns of the same thing. */
  row: Row;
}

/**
 * This year's rows of a ranking, each beside the same thing last year. The two
 * lists are joined by `key`. `before` is null when last year's list does not
 * hold the thing: a list keeps only its top entries, so null is "not in last
 * year's list", never zero.
 */
export function yearRanking(id: MetricId, filters: Filters, key: (row: Row) => string, value: (row: Row) => number | null): RankedRow[] {
  const rows = yearRows(id, filters);
  const before = new Map(rows.before.map((row) => [key(row), value(row)]));
  return rows.now.map((row) => ({ key: key(row), row, now: value(row), before: before.get(key(row)) ?? null }));
}

export interface StackSeries extends YearFigure {
  technology: string;
  /** Job posts that name the technology in each year. */
  posts: { now: number; before: number };
  /** The change in percentage points, as printed. */
  points: number | null;
  /** Share of each month's job posts, in percent. */
  monthly: YearSeries;
}

/**
 * Every technology of the monthly trend (the 40 most named) with its share of
 * job posts: for each year and for each month. Most named this year first.
 */
export function stackSeries(filters: Filters): StackSeries[] {
  const years = yearPair();
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const whole = { now: total(posts.now), before: total(posts.before) };
  const named = new Map<string, Map<string, number>>();
  for (const row of sliceMetric(metrics["technology-trend"], { role_family: filters.role_family, scope: filters.scope })) {
    const months = named.get(text(row.technology)) ?? new Map<string, number>();
    months.set(text(row.month), num(row.job_posts));
    named.set(text(row.technology), months);
  }
  const share = (part: number, of: number) => (of > 0 ? Number(((100 * part) / of).toFixed(2)) : null);
  return [...named]
    .map(([technology, months]) => {
      const side = (name: "now" | "before") => posts[name].map((of, position) => (of === null ? null : share(months.get(monthKey(years[name], position)) ?? 0, of)));
      const count = (name: "now" | "before") => posts[name].reduce<number>((sum, of, position) => sum + (of === null ? 0 : (months.get(monthKey(years[name], position)) ?? 0)), 0);
      const counted = { now: count("now"), before: count("before") };
      const figure = { now: percent(counted.now, whole.now), before: percent(counted.before, whole.before) };
      return { technology, posts: counted, ...figure, points: pointsOf(figure), monthly: { now: side("now"), before: side("before") } };
    })
    .sort((a, b) => (b.now ?? 0) - (a.now ?? 0) || a.technology.localeCompare(b.technology));
}

export interface StackMove {
  technology: string;
  /** Share of the year's job posts that name the technology, in percent. */
  now: number;
  before: number;
  /** The change in percentage points, as printed. */
  points: number;
}

/** A technology named in fewer job posts than this in both years is left out: its share moves too easily. */
const ENOUGH_FOR_A_MOVE = 20;

/**
 * The technologies whose share of job posts moved most between the two years.
 * Percentage points, not percent growth: a technology going from 2 posts to 6
 * has "grown 200%" and means nothing.
 */
export function stackMoves(filters: Filters, count = 5): { rising: StackMove[]; falling: StackMove[] } {
  const moves = stackSeries(filters)
    .filter((entry) => Math.max(entry.posts.now, entry.posts.before) >= ENOUGH_FOR_A_MOVE)
    .flatMap((entry): StackMove[] => (entry.now === null || entry.before === null ? [] : [{ technology: entry.technology, now: entry.now, before: entry.before, points: pointsBetween(entry.now, entry.before) ?? 0 }]))
    // Ranked by the change as printed; two moves that print the same are ordered by the exact change.
    .sort((a, b) => b.points - a.points || b.now - b.before - (a.now - a.before));
  return { rising: moves.filter((move) => move.points > 0).slice(0, count), falling: moves.filter((move) => move.points < 0).slice(-count).reverse() };
}
