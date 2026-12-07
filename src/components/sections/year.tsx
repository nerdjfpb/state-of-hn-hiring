/**
 * Year over year: each month against the same month a year earlier, the slow
 * and busy months of the year, the long history of the thread, and who came back.
 */
import { formatValue } from "@/components/charts/format";
import { ChartCard } from "@/components/tally/chart-card";
import { HistoryLine, type HistoryMark, type HistoryPoint } from "@/components/tally/history-line";
import { Ledger } from "@/components/tally/ledger";
import { SoloRows } from "@/components/tally/solo-rows";
import { Figure } from "@/components/tally/surface";
import { ZeroColumns } from "@/components/tally/zero-columns";
import { key } from "@/lib/dashboard/emphasis";
import { filterNote, num, numOrNull, text } from "@/lib/dashboard/data";
import type { YearFigure } from "@/lib/dashboard/figures";
import { MONTH_NAMES, monthLabel, type Filters } from "@/lib/dashboard/filters";
import { backTitle, halfTotals, halvesChangeTitle, isDip, MONTHS_FULL, rolesBackTitle, seasonTitle, threadSizeTitle, turnTitle } from "@/lib/dashboard/findings";
import { changePercent, openMonth, soFar, total, yearPair, yearSeries } from "@/lib/dashboard/years";
import { metrics } from "@/lib/metrics/files";
import { metricRows } from "@/lib/metrics/metric";
import { count, percent, TopicPage, type CardProps } from "./topic-page";

const HN_ITEM = "https://news.ycombinator.com/item?id=";
/** Under this many job posts in last year, a month-by-month comparison is noise and the headline makes no claim. */
const ENOUGH_POSTS = 20;
const share = (part: number, whole: number): number | null => (whole > 0 ? (100 * part) / whole : null);

/** "11 of 12 months of 2026 had fewer job posts than in 2025", counted from the months both years have. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function monthsHeadline(filters: Filters): string {
  const years = yearPair();
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const pairs = posts.now.flatMap((now, position) => {
    const before = posts.before[position];
    return now !== null && before !== null ? [{ now, before }] : [];
  });
  const fewer = pairs.filter((pair) => pair.now < pair.before).length;
  const more = pairs.filter((pair) => pair.now > pair.before).length;
  if (pairs.length < 3 || total(posts.before) < ENOUGH_POSTS) return `Month by month, ${years.now} against ${years.before}`;
  return `${key(`${Math.max(fewer, more)} of ${pairs.length}`)} months of ${years.now} had ${fewer >= more ? "fewer" : "more"} job posts than in ${years.before}`;
}

export function YearPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const card = { filters, years };
  return (
    <TopicPage
      section="year"
      filters={filters}
      title={monthsHeadline(filters)}
      line={`Each month of ${years.now} against ${years.before}, every thread since 2011, and who came back a year later.`}
    >
      <ChangeCard {...card} className="lg:col-span-8" />
      <HalvesLedger {...card} className="lg:col-span-4" />
      <SeasonCard {...card} className="lg:col-span-6" />
      <ThreadSizesCard {...card} className="lg:col-span-6" />
      <BackCard {...card} className="lg:col-span-5" />
      <RolesBackCard {...card} className="lg:col-span-7" />
    </TopicPage>
  );
}

/**
 * The change in job posts for each month, against the same month a year
 * earlier. The large figure is the change of the whole year; it has no chip
 * beside it, which would only say the same number again.
 */
function ChangeCard({ filters, years, className }: CardProps) {
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const change = changePercent(total(posts.now), total(posts.before));
  const open = openMonth();
  return (
    <ChartCard
      metric={metrics["monthly-volume"]}
      title={turnTitle(posts, years)}
      line={`Change in job posts: each ${years.now} month against the same month of ${years.before}.`}
      className={className}
      figure={<Figure value={formatValue(change, "signed_percent")} caption={`${key(count(total(posts.now)))} job posts in ${years.now}${soFar()}, ${key(count(total(posts.before)))} in ${years.before}`} />}
    >
      <ZeroColumns
        unit={`against ${years.before}`}
        columns={MONTH_NAMES.map((label, position) => {
          const [now, before] = [posts.now[position], posts.before[position]];
          return {
            label,
            value: now !== null && before !== null ? changePercent(now, before) : null,
            rows: [
              { mark: "solid" as const, label: years.now, value: count(now) },
              { mark: "hatch" as const, label: years.before, value: count(before) },
            ],
            note: open?.position === position ? `So far: posts read up to ${open.readUpTo}` : undefined,
          };
        })}
      />
    </ChartCard>
  );
}

/**
 * The year in two halves, and how many roles a job post holds. The totals of
 * the whole year are on the overview; the halves show where the year turned.
 * A half is added up over the months both years have.
 */
function HalvesLedger({ filters, years, className }: CardProps) {
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const roles = yearSeries("monthly-volume", filters, "roles");
  const [first, second] = [halfTotals(posts, 0), halfTotals(posts, 6)];
  const change = (half: YearFigure) => (half.now !== null && half.before !== null ? changePercent(half.now, half.before) : null);
  const perPost = (side: "now" | "before") => (total(posts[side]) > 0 ? total(roles[side]) / total(posts[side]) : null);
  const open = openMonth();
  const mark = (from: number) => (open && open.position >= from && open.position < from + 6 ? ", so far" : "");
  return (
    <Ledger
      years={years}
      title={halvesChangeTitle(change(first), change(second))}
      line={`Job posts in each half of ${years.now}, against the same half of ${years.before}.`}
      className={className}
      rows={[
        { label: `January to June${mark(0)}`, ...first, kind: "count", upIsGood: true },
        { label: `July to December${mark(6)}`, ...second, kind: "count", upIsGood: true },
        { label: "Roles per job post", now: perPost("now"), before: perPost("before"), kind: "ratio" },
      ]}
    />
  );
}

/**
 * The usual size of each calendar month, from the thread sizes of every full
 * year since 2012. A month that is below its year's average in three years of
 * four is a real dip: it is named in the title and drawn in ink.
 */
function SeasonCard({ filters, className }: CardProps) {
  const rows = metricRows(metrics["seasonality"]);
  const signed = (value: number) => formatValue(value, "signed_percent");
  const months = rows.map((row) => ({ name: MONTHS_FULL[num(row.month_of_year) - 1], value: num(row.against_average_month_pct), yearsBelow: num(row.years_below), years: num(row.years) }));
  return (
    <ChartCard
      metric={metrics["seasonality"]}
      title={seasonTitle(months)}
      line={rows.length > 0 ? `How each month compares with its year's average, over ${num(rows[0].years)} full years since 2012.` : undefined}
      note={filterNote("seasonality", filters)}
      className={className}
    >
      <ZeroColumns
        tone="plain"
        unit="against the average month of its year"
        columns={rows.map((row, position) => ({
          label: text(row.month_name),
          value: num(row.against_average_month_pct),
          strong: isDip(months[position]),
          rows: [
            { label: "years below average", value: `${num(row.years_below)} of ${num(row.years)}` },
            { label: "lowest to highest year", value: `${signed(num(row.lowest_year_pct))} to ${signed(num(row.highest_year_pct))}` },
          ],
        }))}
      />
    </ChartCard>
  );
}

/** Every month from the first to the last, so a month with no thread shows as a gap and not as a join. */
function monthsBetween(first: string, last: string): string[] {
  const months: string[] = [];
  let [year, month] = first.split("-").map(Number);
  while (`${year}-${String(month).padStart(2, "0")}` <= last) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    if (++month > 12) [year, month] = [year + 1, 1];
  }
  return months;
}

/** The size of every thread, one point a month, with this year's months marked. */
export function threadPoints(thisYear: string): HistoryPoint[] {
  const rows = metricRows(metrics["thread-sizes"]);
  const sizes = new Map(rows.map((row) => [text(row.month), numOrNull(row.top_level_comments)]));
  const stillOpen = new Set(rows.filter((row) => row.complete === false).map((row) => text(row.month)));
  const months = monthsBetween(text(rows[0].month), text(rows[rows.length - 1].month));
  const firstYear = Number(months[0].slice(0, 4));
  return months.map((month) => ({
    label: monthLabel(month),
    value: sizes.get(month) ?? null,
    // A year name under every third January.
    tick: month.endsWith("-01") && (Number(month.slice(0, 4)) - firstYear) % 3 === 0 ? month.slice(0, 4) : undefined,
    now: month.startsWith(thisYear),
    note: stillOpen.has(month) ? "So far: the thread is still open" : undefined,
  }));
}

/**
 * The size of every thread since 2011: the long view behind the two years.
 * The title compares this year's average thread with the largest year's. Two
 * labels on the chart name the largest thread and this year.
 */
function ThreadSizesCard({ filters, years, className }: CardProps) {
  const rows = metricRows(metrics["thread-sizes"]);
  const points = threadPoints(years.now);
  const largest = rows.reduce((best, row) => (num(row.top_level_comments) > num(best.top_level_comments) ? row : best), rows[0]);
  const byYear = new Map<string, number[]>();
  for (const row of rows) byYear.set(text(row.month).slice(0, 4), [...(byYear.get(text(row.month).slice(0, 4)) ?? []), num(row.top_level_comments)]);
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  // A year counts when all twelve of its threads are in the data; this year counts as far as it has come.
  const averages = [...byYear].filter(([year, values]) => values.length === 12 || year === years.now).map(([year, values]) => ({ year, average: average(values) }));
  const thisYear = averages.find((entry) => entry.year === years.now)?.average ?? null;
  const place = (label: string) => points.findIndex((point) => point.label === label);
  const highestNow = points.reduce((best, point, position) => (point.now && (point.value ?? 0) > (points[best]?.value ?? -1) ? position : best), -1);
  const marks: HistoryMark[] = [
    { position: place(monthLabel(text(largest.month))), label: `${monthLabel(text(largest.month))}: ${count(num(largest.top_level_comments))}` },
    { position: highestNow, label: years.now },
  ].filter((mark) => mark.position >= 0);
  return (
    <ChartCard
      metric={metrics["thread-sizes"]}
      title={threadSizeTitle(averages, years.now)}
      line={`Top-level comments in each of ${count(rows.length)} monthly threads.`}
      note={filterNote("thread-sizes", filters)}
      className={className}
      figure={<Figure value={count(num(largest.top_level_comments))} caption={`top-level comments in ${monthLabel(text(largest.month))}, the largest thread | ${count(thisYear)} in an average ${years.now} thread${soFar()}`} />}
    >
      <HistoryLine points={points} unit="top-level comments" marks={marks} />
    </ChartCard>
  );
}

/** Of last year's companies, how many posted again this year. */
function BackCard({ filters, years, className }: CardProps) {
  const rows = metricRows(metrics["companies-back-after-a-year"]).filter((row) => text(row.month).startsWith(years.now));
  const sum = (column: string) => rows.reduce((all, row) => all + num(row[column]), 0);
  const companies = sum("companies_year_before");
  const within = share(sum("back_within_12_months"), companies);
  return (
    <ChartCard
      metric={metrics["companies-back-after-a-year"]}
      title={backTitle(within, years) ?? "Who came back"}
      line={`Companies from a ${years.before} thread, and whether they posted again.`}
      note={filterNote("companies-back-after-a-year", filters)}
      className={className}
      figure={<Figure value={percent(within)} caption={`of the companies in a ${years.before} thread posted again within 12 months`} />}
    >
      <SoloRows
        kind="percent"
        unit={`of ${years.before}'s companies`}
        top={100}
        track
        labels="wide"
        rows={[
          { label: "Back within 12 months", value: within, detail: `${count(sum("back_within_12_months"))} of ${count(companies)}, counted month by month` },
          { label: "Back in the same month, a year on", value: share(sum("back_same_month"), companies), detail: `${count(sum("back_same_month"))} of ${count(companies)}` },
          { label: "Same role listed again", value: share(sum("roles_still_listed"), sum("roles_year_before")), detail: `${count(sum("roles_still_listed"))} of ${count(sum("roles_year_before"))} roles` },
        ]}
      />
    </ChartCard>
  );
}

/**
 * The roles themselves: the same company, the same title, the same month, one
 * year apart. The list shows one role from each of the newest months (and no
 * company twice), so it is not eight rows of the same two dates. Each date is
 * a link to the post on Hacker News.
 */
function RolesBackCard({ filters, className }: CardProps) {
  const rows = metricRows(metrics["roles-back-after-a-year"]).reverse();
  const shown: typeof rows = [];
  for (const row of rows) {
    if (shown.length === 8) break;
    if (shown.some((earlier) => earlier.month === row.month || earlier.company_name === row.company_name)) continue;
    shown.push(row);
  }
  const link = (id: number, label: string) => (
    <a href={`${HN_ITEM}${id}`} rel="noreferrer" className="whitespace-nowrap text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent">
      {label}
    </a>
  );
  return (
    <ChartCard
      metric={metrics["roles-back-after-a-year"]}
      title={rolesBackTitle(rows.length)}
      note={[`One role from each of the newest ${shown.length} months, of ${count(rows.length)} in all.`, filterNote("roles-back-after-a-year", filters)].filter(Boolean).join(" ")}
      className={className}
    >
      <ul className="flex flex-col">
        {shown.map((row) => (
          <li key={`${num(row.post)}-${text(row.title)}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-line py-2.5 text-[13px] first:pt-0 last:border-0">
            <span className="min-w-0 flex-1 basis-56">
              <span className="font-medium text-ink">{text(row.company_name)}</span>
              <span className="text-ink-2"> | {text(row.title)}</span>
            </span>
            <span className="text-ink-2">
              {link(num(row.post_year_before), monthLabel(text(row.year_before)))} and {link(num(row.post), monthLabel(text(row.month)))}
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}
