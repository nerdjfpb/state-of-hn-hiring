/** The companies in the saved metric files: who posts again and again, and what each listed month by month. */
import { metrics } from "../metrics/files";
import { metricRows } from "../metrics/metric";
import { num, text, type Row } from "./data";
import { key } from "./emphasis";

/** Every company that posted in two or more months, most active first. */
export function repeatCompanies(): Row[] {
  return metricRows(metrics["company-repeat-posts"]);
}

/** The headline of the companies page: "{1,284} companies came back to hire again". The page and its link preview picture both call this. */
export const companiesHeadline = (): string => `${key(repeatCompanies().length.toLocaleString("en-US"))} companies came back to hire again`;

/** The keys of the companies that have a month-by-month page (three or more active months). */
export function timelineKeys(): Set<string> {
  return new Set(metrics["company-timeline"].rows.map((row) => String(row[0])));
}

/** One company's summary row and its months, or null when it has no page. */
export function companyTimeline(key: string): { company: Row; months: Row[] } | null {
  const months = metricRows(metrics["company-timeline"]).filter((row) => row.company_key === key);
  const company = repeatCompanies().find((row) => row.company_key === key);
  if (months.length === 0 || !company) return null;
  return { company, months: months.sort((a, b) => text(a.month).localeCompare(text(b.month))) };
}

/** The companies whose pages are built ahead of time: the ones active in the most months. */
export function busiestTimelineKeys(limit: number): string[] {
  const keys = timelineKeys();
  return repeatCompanies()
    .filter((row) => keys.has(text(row.company_key)))
    .sort((a, b) => num(b.months_active) - num(a.months_active) || num(b.roles) - num(a.roles))
    .slice(0, limit)
    .map((row) => text(row.company_key));
}

/** A company that posted in this many months or more has posted for a year's worth of threads. */
export const A_YEAR_OF_MONTHS = 12;

export interface PostingGroups {
  /** Every company in the data. */
  companies: number;
  /** The companies that posted in one month only. */
  once: number;
  /** The companies that posted in a year's worth of months or more. */
  often: number;
  groups: { label: string; companies: number }[];
}

/**
 * Every company in the data by how many monthly threads it posted in. One set
 * of groups for the Market page and the Companies page, so the two cannot
 * disagree. A company is new in one month only, its first, so the new
 * companies of every month add up to every company.
 */
export function postingGroups(): PostingGroups {
  const repeat = repeatCompanies();
  const companies = metricRows(metrics["companies-new-and-returning"]).reduce((all, row) => all + num(row.new_companies), 0);
  const between = (from: number, to = Infinity) => repeat.filter((row) => num(row.months_active) >= from && num(row.months_active) <= to).length;
  const once = companies - repeat.length;
  const often = between(A_YEAR_OF_MONTHS);
  return {
    companies,
    once,
    often,
    groups: [
      { label: "One month only", companies: once },
      { label: "2 to 5 months", companies: between(2, 5) },
      { label: `6 to ${A_YEAR_OF_MONTHS - 1} months`, companies: between(6, A_YEAR_OF_MONTHS - 1) },
      { label: `${A_YEAR_OF_MONTHS} months or more`, companies: often },
    ],
  };
}

/**
 * The months each repeat company posted in, as text with one character for
 * each month of the data, oldest first: "1" it posted, "0" it did not.
 * A company with exactly two active months has no month-by-month rows (those
 * start at three): its two months are its first and its last.
 */
export function activityStrips(months: string[]): Map<string, string> {
  const active = new Map<string, Set<string>>();
  const add = (key: string, month: string) => active.set(key, (active.get(key) ?? new Set<string>()).add(month));
  for (const row of metricRows(metrics["company-timeline"])) add(text(row.company_key), text(row.month));
  for (const row of repeatCompanies()) {
    if (num(row.months_active) !== 2) continue;
    add(text(row.company_key), text(row.first_month));
    add(text(row.company_key), text(row.last_month));
  }
  return new Map([...active].map(([key, posted]) => [key, months.map((month) => (posted.has(month) ? "1" : "0")).join("")]));
}
