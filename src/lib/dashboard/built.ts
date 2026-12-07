/**
 * The numbers of the "How it was built" page.
 *
 * Two kinds:
 *
 *   counted    from the saved metric files, so they move with the data: job
 *              posts, roles, threads, queries.
 *   measured   once, when the check and the full reading were run. They are
 *              written here by hand, each with the file it comes from.
 *
 * A test (built.test.ts) scores the held-out run again from the files in
 * evals/ and fails when a number of the check written here is wrong.
 */
import { metricIndex, metrics } from "../metrics/files";
import type { Metric } from "../metrics/metric";
import { FOLLOWED, POST, RETURNED, type ExampleCounts } from "./built-example";
import { key } from "./emphasis";
import { openMonth, yearPair, yearShare } from "./years";

/**
 * The proof the page links to, as paths in the repository. A test checks that
 * each one exists, so the page never links to a file that was moved.
 */
export const PROOF = {
  /** The score of the reader on the held-out posts, field by field. */
  holdoutReport: "evals/runs/v5/holdout.md",
  /** One file a query. */
  queries: "db/metrics",
  /** The posts labelled by hand, with their labels. The footer links to it. */
  labels: "evals/ground-truth.json",
} as const;

/**
 * The check: posts labelled by hand, and the reader scored against them.
 * Source: evals/ground-truth.json and evals/runs/v5/holdout.md (run once, 2026-12-05).
 */
export const CHECK = {
  /** Posts labelled by hand. */
  labelled: 50,
  /** Of those, the posts the prompt was never tuned on. The score below is theirs. */
  heldOut: 16,
  /** Fields with a pass bar, and how many of them the reader met on the held-out posts. */
  bars: 8,
  barsMet: 7,
  /** The one bar missed, in plain words. It has one labelled value among the held-out posts. */
  missed: "the company’s stack",
} as const;

/**
 * The full reading of every post by the model.
 * Source: the full run of 2026-12-05, added up from the report of each batch (`pnpm backfill report`),
 * plus the refresh of 2026-12-07: 6 new posts and 3 edited ones, $0.17.
 */
export const READING = {
  model: "Claude Opus 5.5",
  /** Models scored on the same labelled posts before one was picked. */
  modelsTried: 4,
  /** Top-level comments read. Some turn out not to be job posts. */
  posts: 7329,
  costUsd: 58.61,
  /** What the cached prompt took off the bill, in percent. */
  cacheSavedPercent: 63,
} as const;

/** "2026-12" becomes "December 2026". */
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function longMonth(month: string): string {
  const [year, number] = month.split("-");
  return `${LONG_MONTHS[Number(number) - 1]} ${year}`;
}

export interface BuiltCounts {
  /** Monthly threads in the data. */
  threads: number;
  firstMonth: string;
  lastMonth: string;
  jobPosts: number;
  roles: number;
  /** Saved queries: one a chart, and one for the skill gap. */
  queries: number;
  /** This year, for the limits of the data: "2026". */
  year: string;
  /** The share of this year's roles that state pay, in percent. Null when the saved file has no role for the year. */
  payShown: number | null;
  /** The newest month while its thread is still open: "December 2026", read up to "7 Dec". Null once it has closed. */
  open: { month: string; readUpTo: string } | null;
}

/** The counted numbers, from the saved files. */
export function builtCounts(): BuiltCounts {
  const volume = metrics["monthly-volume"];
  const at = (column: string) => volume.columns.indexOf(column);
  const [family, scope, posts, roles] = [at("role_family"), at("scope"), at("job_posts"), at("roles")];
  let jobPosts = 0;
  let roleCount = 0;
  for (const row of volume.rows) {
    // The rows with no filter on: every role family, every work mode.
    if (row[family] !== "all" || row[scope] !== "all") continue;
    jobPosts += Number(row[posts]);
    roleCount += Number(row[roles]);
  }
  const months = metricIndex.months;
  const years = yearPair();
  const open = openMonth();
  return {
    year: years.now,
    payShown: yearShare("salary-transparency", { role_family: "all", scope: "all", period: "all" }, "with_pay", "roles").now,
    open: open && { month: `${LONG_MONTHS[open.position]} ${years.now}`, readUpTo: open.readUpTo },
    threads: months.length,
    firstMonth: longMonth(months[0].month),
    lastMonth: longMonth(months[months.length - 1].month),
    jobPosts,
    roles: roleCount,
    queries: metricIndex.metrics.length,
  };
}

/** The years the data covers, as they are written: "2025–2026". Data of one year alone gives "2025". */
export function dataYears(): string {
  const months = metricIndex.months;
  const [first, last] = [months[0].month, months[months.length - 1].month].map((month) => month.slice(0, 4));
  return first === last ? first : `${first}–${last}`;
}

/** The rows of a saved file as objects, a column a key. */
function rowsOf(metric: Metric): Record<string, unknown>[] {
  return metric.rows.map((row) => Object.fromEntries(metric.columns.map((column, at) => [column, row[at]])));
}

/**
 * The numbers the example post (built-example.ts) is one part of, from the saved files.
 * Throws when a row is missing, so the build stops and the page never shows a wrong number.
 */
export function exampleCounts(): ExampleCounts {
  const thread = rowsOf(metrics["thread-sizes"]).find((row) => row.month === POST.month);
  const company = rowsOf(metrics["company-repeat-posts"]).find((row) => row.company_name === RETURNED.company);
  const named = (year: string) => {
    const row = rowsOf(metrics["top-technologies"]).find((item) => item.period === year && item.role_family === "all" && item.scope === "all" && item.technology === FOLLOWED);
    if (!row) throw new Error(`No row for ${FOLLOWED} in ${year} in top-technologies.`);
    return { year, posts: Number(row.job_posts), of: Number(row.of_job_posts) };
  };
  if (!thread || !company) throw new Error("The example post is missing from thread-sizes or company-repeat-posts.");
  const [year] = POST.month.split("-");
  return {
    threadComments: Number(thread.top_level_comments),
    now: named(year),
    before: named(String(Number(year) - 1)),
    companyMonths: Number(company.months_active),
    ofMonths: Number(company.of_months),
  };
}

/** 15567 becomes "15,567". */
export const whole = (value: number): string => Math.round(value).toLocaleString("en-US");

/** The headline of the page: "How {7,147} job posts became charts". The page and its link preview picture both call this. */
export const builtHeadline = (counts: BuiltCounts): string => `How ${key(whole(counts.jobPosts))} job posts became charts`;
