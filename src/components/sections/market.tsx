/**
 * Market: how many companies post each month, who is new, which roles stay
 * listed, what kinds of role are on offer, and how often a company posts.
 * This year against last year.
 *
 * The title of a card is its finding ("The pullback hit hard after June"),
 * worked out from the figures the card draws, for the active role and work
 * mode. When the figures say too little, the title is the plain name of the
 * chart. The line under it says what is counted.
 *
 * Every month counts as it stands, as on every other page. While the newest
 * thread is still open, the words beside an average say so ("so far").
 */
import { ChartCard } from "@/components/tally/chart-card";
import { Delta, toneOf } from "@/components/tally/chip";
import { Ledger } from "@/components/tally/ledger";
import { ShiftRows } from "@/components/tally/shift-rows";
import { SplitBar, type Part } from "@/components/tally/split-bar";
import { SoloRows } from "@/components/tally/solo-rows";
import { Figure } from "@/components/tally/surface";
import { YearColumns } from "@/components/tally/year-columns";
import { YearLines } from "@/components/tally/year-lines";
import { filterNote, num, text } from "@/lib/dashboard/data";
import { MONTH_NAMES, ROLE_FAMILY_LABELS, monthLabel, type Filters } from "@/lib/dashboard/filters";
import { A_YEAR_OF_MONTHS, postingGroups } from "@/lib/dashboard/companies";
import { capital, inTen } from "@/lib/dashboard/findings";
import { changeHeadline, changePercent, openMonth, pointsOf, soFar, total, yearPair, yearSeries, type YearFigure, type YearPair, type YearSeries } from "@/lib/dashboard/years";
import { ROLE_FAMILIES } from "@/lib/extraction/schema";
import { metricIndex, metrics } from "@/lib/metrics/files";
import { metricRows } from "@/lib/metrics/metric";
import { key } from "@/lib/dashboard/emphasis";
import { count, percent, TopicPage, type CardProps } from "./topic-page";

/** Under this many companies in an average month of last year, a percentage is noise and the headline makes no claim. */
const ENOUGH_COMPANIES = 10;
/** Under this many roles in a year, a share of them is noise and the title stays plain. */
const ENOUGH_ROLES = 20;
/** A company that posted in this many months or more posted in a year's worth of threads. */

const share = (part: number, whole: number): number | null => (whole > 0 ? (100 * part) / whole : null);

/** An average month of each year, counted over the months that both years have. */
interface AverageMonth {
  /** The places of the months that are counted: 0 for January. */
  months: number[];
  companies: YearFigure;
  posts: YearFigure;
  roles: YearFigure;
  /** Roles on offer for each company that posted. */
  perCompany: YearFigure;
}

function averageMonth(filters: Filters): AverageMonth {
  const series = (column: string) => yearSeries("monthly-volume", filters, column);
  const [companies, posts, roles] = [series("companies"), series("job_posts"), series("roles")];
  const months = companies.now.flatMap((now, position) => (now !== null && companies.before[position] !== null ? [position] : []));
  const sum = (values: (number | null)[]) => months.reduce((all, position) => all + (values[position] ?? 0), 0);
  const mean = (of: YearSeries): YearFigure => (months.length > 0 ? { now: sum(of.now) / months.length, before: sum(of.before) / months.length } : { now: null, before: null });
  const each = (side: "now" | "before") => (sum(companies[side]) > 0 ? sum(roles[side]) / sum(companies[side]) : null);
  return {
    months,
    companies: mean(companies),
    posts: mean(posts),
    roles: mean(roles),
    perCompany: { now: each("now"), before: each("before") },
  };
}

/**
 * The headline of the page. When fewer companies post and each of them lists
 * about as many roles as before, it says both: "20% fewer companies are
 * hiring, each with as many roles as before". Otherwise it is the change in
 * companies alone. ("Not smaller teams" would claim more than is counted: the
 * data has roles on offer, not the size of a team.)
 */
function headline(month: AverageMonth, years: YearPair): string {
  const plain = `Companies hiring, ${years.now} against ${years.before}`;
  const { now, before } = month.companies;
  if (now === null || before === null || before < ENOUGH_COMPANIES) return plain;
  const companies = changePercent(now, before);
  const each = month.perCompany.now !== null && month.perCompany.before !== null ? changePercent(month.perCompany.now, month.perCompany.before) : null;
  if (companies !== null && companies <= -3 && each !== null && Math.abs(each) < 5) return `${key(`${Math.round(-companies)}% fewer`)} companies are hiring, each with as many roles as before`;
  return changeHeadline("Companies hiring each month", month.companies, plain);
}

/** The line under the headline: "257 companies posted in an average 2026 month so far, down from 322 in 2025." */
function headlineLine(month: AverageMonth, years: YearPair): string {
  const { now, before } = month.companies;
  if (now === null || before === null) return "How many companies post each month, who is new, and which roles stay listed.";
  const [shown, shownBefore] = [Math.round(now), Math.round(before)];
  const against = shown < shownBefore ? "down from" : shown > shownBefore ? "up from" : "the same as";
  return `${key(count(now))} ${shown === 1 ? "company" : "companies"} posted in an average ${years.now} month${soFar()}, ${against} ${key(count(before))} in ${years.before}.`;
}

/**
 * The title of the month chart: how the months from July on went against the
 * first half. "The pullback hit hard after June" when the change against last
 * year is at least 20 points worse from July on. A half needs three counted months.
 */
function monthsTitle(companies: YearSeries, months: number[]): string {
  const plain = "Companies hiring by month";
  const half = (from: number): number | null => {
    const counted = months.filter((position) => position >= from && position < from + 6);
    const sum = (side: "now" | "before") => counted.reduce((all, position) => all + (companies[side][position] ?? 0), 0);
    return counted.length >= 3 && sum("before") >= ENOUGH_COMPANIES * counted.length ? changePercent(sum("now"), sum("before")) : null;
  };
  const [first, second] = [half(0), half(6)];
  if (first === null || second === null) return plain;
  const gap = second - first;
  if (gap <= -10 && second <= -3) return gap <= -20 ? "The pullback hit hard after June" : "The pullback grew after June";
  if (gap >= 10 && second >= 3) return "Hiring picked up after June";
  return plain;
}

/** The headline for a role and a work mode. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export const marketHeadline = (filters: Filters): string => headline(averageMonth(filters), yearPair());

export function MarketPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const month = averageMonth(filters);
  const card = { filters, years };
  return (
    <TopicPage section="market" filters={filters} title={marketHeadline(filters)} line={headlineLine(month, years)}>
      <CompaniesCard {...card} className="lg:col-span-8" />
      <MonthLedger {...card} className="lg:col-span-4" />
      <ReturningCard {...card} className="lg:col-span-6" />
      <CarriedCard {...card} className="lg:col-span-6" />
      <RolesCard {...card} className="lg:col-span-7" />
      <PostingCard {...card} className="lg:col-span-5" />
    </TopicPage>
  );
}

/** Companies with a job post in each month of this year, beside the same month of last year. */
function CompaniesCard({ filters, years, className }: CardProps) {
  const companies = yearSeries("monthly-volume", filters, "companies");
  return (
    <ChartCard
      metric={metrics["monthly-volume"]}
      title={monthsTitle(companies, averageMonth(filters).months)}
      line={`Distinct companies posting each month: ${years.now} beside the same month of ${years.before}.`}
      className={className}
    >
      <YearColumns years={years} months={MONTH_NAMES} values={companies} upIsGood average open={openMonth()?.position} />
    </ChartCard>
  );
}

/** An average month of each year, in three numbers that multiply out: companies, times roles for each, is roles on offer. */
function MonthLedger({ filters, years, className }: CardProps) {
  const month = averageMonth(filters);
  return (
    <Ledger
      years={years}
      title="Inside an average month"
      line={`The average month of ${years.now}${soFar()}, against ${years.before}.`}
      className={className}
      rows={[
        { label: "Companies hiring", ...month.companies, kind: "count", upIsGood: true },
        { label: "Roles on offer", ...month.roles, kind: "count", upIsGood: true },
        { label: "Roles per company", ...month.perCompany, kind: "ratio" },
      ]}
    />
  );
}

/**
 * This year's companies by their own history in the data. Last year is not
 * shown: it is the first year in the data, so every company looks new in it.
 */
function ReturningCard({ filters, years, className }: CardProps) {
  const rows = metricRows(metrics["companies-new-and-returning"]).filter((row) => text(row.month).startsWith(years.now));
  const sum = (column: string) => rows.reduce((all, row) => all + num(row[column]), 0);
  const all = sum("companies");
  const stayed = sum("also_posted_the_month_before");
  const back = sum("returning_companies") - stayed;
  const returning = share(sum("returning_companies"), all);
  const start = monthLabel(metricIndex.months[0].month);
  const parts: Part[] = [
    { label: "Posted the month before too", value: share(stayed, all), fill: "bg-accent", detail: `${count(stayed)} of ${count(all)} companies, counted month by month` },
    { label: "Back after a gap", value: share(back, all), fill: "bg-[color-mix(in_srgb,var(--accent)_42%,var(--sheet))]", detail: `${count(back)} of ${count(all)}` },
    { label: `First time since ${start}`, value: share(sum("new_companies"), all), fill: "bg-[color-mix(in_srgb,var(--ink-2)_24%,var(--sheet))]", detail: `${count(sum("new_companies"))} of ${count(all)}. The data starts in ${start}, so a company that posted before then counts as new.` },
  ];
  return (
    <ChartCard
      metric={metrics["companies-new-and-returning"]}
      title={returning !== null && returning >= 10 ? `${capital(inTen(returning))} hiring companies are repeat posters` : `New and returning companies, ${years.now}`}
      line="Share of each month's companies that had posted in an earlier thread."
      note={filterNote("companies-new-and-returning", filters)}
      className={className}
      figure={<Figure value={percent(returning)} caption={`of the companies in a ${years.now} month had posted before`} />}
    >
      <SplitBar parts={parts} unit={`of companies, ${years.now}`} />
    </ChartCard>
  );
}

/** How many roles were also listed, with the same title, the month before. */
function CarriedCard({ filters, years, className }: CardProps) {
  const carried = yearSeries("roles-new-and-carried-over", filters, "carried_over");
  const roles = yearSeries("roles-new-and-carried-over", filters, "roles");
  // The first month of the data has no month before it, so it cannot carry a role over. That January is left out of both years.
  const skip = metricIndex.months[0].month === `${years.before}-01` ? 1 : 0;
  const sum = (values: (number | null)[]) => values.slice(skip).reduce<number>((all, value) => all + (value ?? 0), 0);
  const figure = { now: share(sum(carried.now), sum(roles.now)), before: share(sum(carried.before), sum(roles.before)) };
  const monthly = (side: "now" | "before") => carried[side].map((value, position) => (value === null || (side === "before" && position < skip) ? null : share(value, roles[side][position] ?? 0)));
  // The pill is worked out from the two figures as they are printed (pointsOf), so it never disagrees with them.
  const change = pointsOf(figure);
  const known = figure.now !== null && figure.now >= 10 && Math.min(sum(roles.now), sum(roles.before)) >= ENOUGH_ROLES;
  const against = !known || change === null ? "" : Math.abs(change) < 0.05 ? `, unchanged from ${years.before}` : `, ${change > 0 ? "up" : "down"} from ${percent(figure.before)} in ${years.before}`;
  return (
    <ChartCard
      metric={metrics["roles-new-and-carried-over"]}
      title={known ? `${capital(inTen(figure.now ?? 0))} roles carry over to the next month` : "Roles still listed a month later"}
      line={`Same company and title in two months running${against}.`}
      note={skip > 0 ? `The ${years.before} line starts in ${MONTH_NAMES[skip]}: ${monthLabel(metricIndex.months[0].month)} has no month before it in the data.` : undefined}
      className={className}
      figure={
        <Figure value={percent(figure.now)} caption={`of ${years.now} roles were also listed the month before | ${percent(figure.before)} in ${years.before}`}>
          <Delta value={change} kind="points" tone={toneOf(change)} against={years.before} />
        </Figure>
      }
    >
      <YearLines years={years} months={MONTH_NAMES} values={{ now: monthly("now"), before: monthly("before") }} />
    </ChartCard>
  );
}

/**
 * Each kind of role as a share of all roles, this year beside last year.
 * The card draws every kind of role, so it follows the work mode and not the role that is picked.
 */
function RolesCard({ filters, years, className }: CardProps) {
  const rolesOf = (family: string) => {
    const roles = yearSeries("monthly-volume", { ...filters, role_family: family }, "roles");
    return { now: total(roles.now), before: total(roles.before) };
  };
  const whole = rolesOf("all");
  const rows = ROLE_FAMILIES.map((family) => {
    const roles = rolesOf(family);
    const figure = { now: share(roles.now, whole.now), before: share(roles.before, whole.before) };
    return { family, label: ROLE_FAMILY_LABELS[family], ...figure, points: pointsOf(figure) };
  })
    .filter((row) => (row.now ?? 0) > 0 || (row.before ?? 0) > 0)
    // Largest first; "Other roles" is what is left over, so it goes last.
    .sort((a, b) => Number(a.family === "other") - Number(b.family === "other") || (b.now ?? 0) - (a.now ?? 0));
  return (
    <ChartCard
      metric={metrics["monthly-volume"]}
      title="Where the open roles actually are"
      line={`Each kind of role as a share of all roles, ${years.now} beside ${years.before}.`}
      className={className}
    >
      <ShiftRows years={years} rows={Math.min(whole.now, whole.before) >= ENOUGH_ROLES ? rows : []} labels="wide" />
    </ChartCard>
  );
}

/** Every company in the data, by how many months it posted in. The months span both years, so the bars are grey. */
function PostingCard({ filters, className }: CardProps) {
  const { companies, once, often, groups } = postingGroups();
  return (
    <ChartCard
      metric={metrics["company-repeat-posts"]}
      title={(share(once, companies) ?? 0) > 50 ? "Most companies post once, a few keep posting" : "How often a company posts"}
      line={`Every company, by how many of the ${metricIndex.months.length} threads it posted in.`}
      note={filterNote("company-repeat-posts", filters)}
      more={{ href: "/companies", label: "See companies" }}
      className={className}
      figure={<Figure value={percent(share(once, companies))} caption={`of the ${key(count(companies))} companies posted in one month only | ${key(count(often))} posted in ${A_YEAR_OF_MONTHS} months or more`} />}
    >
      <SoloRows rows={groups.map((group) => ({ label: group.label, value: share(group.companies, companies), detail: `${count(group.companies)} of ${count(companies)} companies` }))} kind="percent" unit="of companies" tone="plain" />
    </ChartCard>
  );
}
