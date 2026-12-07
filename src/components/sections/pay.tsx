/**
 * Pay: how many roles state it, and what they pay by role, level, work mode,
 * technology and country. This year against last year, in US dollars a year.
 *
 * Every row of a pay chart prints how many salaries it stands on, and a change
 * in percent is worked out from the two amounts as they are printed.
 */
import { ChartCard } from "@/components/tally/chart-card";
import { Delta, toneOf } from "@/components/tally/chip";
import { Ledger } from "@/components/tally/ledger";
import { PayRows, type PayRow } from "@/components/tally/pay-rows";
import { Empty, Figure } from "@/components/tally/surface";
import { YearLines } from "@/components/tally/year-lines";
import { filterNote, num, numOrNull, text, type Row } from "@/lib/dashboard/data";
import { MONTH_NAMES, ROLE_FAMILY_LABELS, SCOPE_LABELS, SCOPES, type Filters } from "@/lib/dashboard/filters";
import { placeInSentence, placeName, SENIORITY_IN_SENTENCE, SENIORITY_LABELS, SENIORITY_ORDER } from "@/lib/dashboard/labels";
import { key } from "@/lib/dashboard/emphasis";
import { climbTitle, countryPayTitle, levelMovesTitle, levelStepTitle, payExtremesTitle, payHeadline, payMarkTitle, payShownTitle, reachedTitle, scopeGapTitle, topPaidTitle, type PaidRow } from "@/lib/dashboard/findings";
import { medianPay, soFar, yearPair, yearRanking, yearShare, type RankedRow } from "@/lib/dashboard/years";
import { metrics, type MetricId } from "@/lib/metrics/files";
import { sliceMetric } from "@/lib/metrics/metric";
import { count, percent, TopicPage, usd, type CardProps } from "./topic-page";

const QUARTER_NAMES = ["Jan to Mar", "Apr to Jun", "Jul to Sep", "Oct to Dec"];

/** Short enough for the name column of a half-width card. The full name is in the hover readout. */
const SCOPE_SHORT: Record<string, string> = { remote_worldwide: "Remote, worldwide", remote_restricted: "Remote, limited", remote_region_not_stated: "Remote, not stated", onsite_or_hybrid: "Onsite or hybrid", not_stated: "Not stated" };

/** A country is shown, and a row is named in a title, from this many salaries. */
const ENOUGH_SALARIES = 20;

const median = (row: Row) => (typeof row.median_usd === "number" ? row.median_usd : null);

/** A row of a pay ranking with last year's number of salaries beside last year's median. */
type Ranked = RankedRow & { countBefore: number };

/** A pay ranking of the two years, joined by `keyOf`. */
function ranking(id: MetricId, filters: Filters, keyOf: (row: Row) => string): Ranked[] {
  const counts = new Map(yearRanking(id, filters, keyOf, (row) => num(row.roles_with_pay)).map((entry) => [entry.key, entry.before ?? 0]));
  return yearRanking(id, filters, keyOf, median).map((entry) => ({ ...entry, countBefore: counts.get(entry.key) ?? 0 }));
}

/** A row of a pay ranking as a row of the chart. */
const toPay = (entry: Ranked, label: string, strong = false, full?: string): PayRow => ({
  label,
  full,
  low: num(entry.row.p25_usd),
  mid: num(entry.row.median_usd),
  high: num(entry.row.p75_usd),
  before: entry.before,
  count: num(entry.row.roles_with_pay),
  countBefore: entry.countBefore,
  strong,
});

/** A row of the chart as a row a title can be worked out from. */
const toPaid = (row: PayRow, label = row.label): PaidRow => ({ label, median: row.mid || null, before: row.before, count: row.count, countBefore: row.countBefore });

/** The levels with a name that reads in a sentence ("staff", "mid-level"), for a title. */
const levelsOf = (filters: Filters): PaidRow[] =>
  ranking("salary-by-seniority", filters, (row) => text(row.seniority))
    .filter((entry) => SENIORITY_IN_SENTENCE[entry.key])
    .map((entry) => toPaid(toPay(entry, SENIORITY_IN_SENTENCE[entry.key])));

/** The headline for a role and a work mode. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function payPageHeadline(filters: Filters): string {
  const years = yearPair();
  return payHeadline({ now: medianPay(filters, years.now).median, before: medianPay(filters, years.before).median }, levelsOf(filters), years, key) ?? `Pay, ${years.now} against ${years.before}`;
}

export function PayPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const now = medianPay(filters, years.now);
  const before = medianPay(filters, years.before);
  const card = { filters, years };
  return (
    <TopicPage
      section="pay"
      filters={filters}
      title={payPageHeadline(filters)}
      line={
        now.median === null
          ? "Fewer than 5 roles name a salary here. Try a wider role or work mode."
          : `${key(usd(now.median))} a year is the median of the ${count(now.roles)} salaries named in ${years.now}${soFar()}${before.median === null ? "" : `. In ${years.before} it was ${key(usd(before.median))}`}. US dollars, at the middle of each range.`
      }
    >
      <QuarterCard {...card} className="lg:col-span-7" />
      <PayLedger {...card} className="lg:col-span-5" />
      <RoleCard {...card} className="lg:col-span-12" />
      <LevelCard {...card} className="lg:col-span-6" />
      <ScopeCard {...card} className="lg:col-span-6" />
      <TechnologyCard {...card} className="lg:col-span-7" />
      <div className="flex flex-col gap-4 lg:col-span-5">
        <CountryCard {...card} className="flex-1" />
        <StatedCard {...card} className="flex-1" />
      </div>
    </TopicPage>
  );
}

/** Median pay in each quarter of the two years: two dots on a scale that covers the medians only, so a gap of a few thousand dollars shows. */
function QuarterCard({ filters, years, className }: CardProps) {
  const rows = sliceMetric(metrics["salary-over-time"], { role_family: filters.role_family, scope: filters.scope });
  const of = (year: string, quarter: number) => rows.find((row) => row.quarter === `${year}-Q${quarter}`);
  const quarters = QUARTER_NAMES.map((label, position) => ({ label, row: of(years.now, position + 1), last: of(years.before, position + 1) }));
  const medians = quarters.map((quarter) => ({ now: numOrNull(quarter.row?.median_usd), before: numOrNull(quarter.last?.median_usd) }));
  const shown: PayRow[] = quarters.flatMap((quarter, position) => {
    const mid = medians[position].now;
    if (mid === null || !quarter.row) return [];
    return [{ label: quarter.label, low: num(quarter.row.p25_usd), mid, high: num(quarter.row.p75_usd), before: medians[position].before, count: num(quarter.row.roles_with_pay), countBefore: num(quarter.last?.roles_with_pay) }];
  });
  return (
    <ChartCard metric={metrics["salary-over-time"]} title={climbTitle(medians, years)} line="Median of the salaries named in each quarter, US dollars a year." className={className}>
      {shown.length === 0 ? <Empty>No quarter has 5 salaries here. Try a wider role or work mode.</Empty> : <PayRows years={years} rows={shown} band={false} />}
    </ChartCard>
  );
}

/** Pay in three numbers: the median, and how many roles say anything about it. */
function PayLedger({ filters, years, className }: CardProps) {
  const stated = yearShare("salary-transparency", filters, "with_pay", "roles");
  const equity = yearShare("salary-transparency", filters, "mention_equity", "roles");
  return (
    <Ledger
      years={years}
      title="Pay at a glance"
      line={`${years.now} against ${years.before}.`}
      className={className}
      rows={[
        { label: "Median yearly pay", now: medianPay(filters, years.now).median, before: medianPay(filters, years.before).median, kind: "usd", upIsGood: true },
        { label: "Roles that show the pay", now: stated.now, before: stated.before, kind: "percent", change: "points", upIsGood: true },
        { label: "Roles that mention equity", now: equity.now, before: equity.before, kind: "percent", change: "points" },
      ]}
    />
  );
}

/** Pay for every role, so the one picked in the filter bar can be compared with the others. */
function RoleCard({ filters, years, className }: CardProps) {
  const rows = ranking("salary-by-role-family", filters, (row) => text(row.role_family))
    .filter((entry) => entry.key !== "all")
    .sort((a, b) => (b.now ?? 0) - (a.now ?? 0))
    .map((entry) => toPay(entry, ROLE_FAMILY_LABELS[entry.key] ?? entry.key, entry.key === filters.role_family));
  return (
    <ChartCard
      metric={metrics["salary-by-role-family"]}
      title={payMarkTitle(rows.filter((row) => row.label !== ROLE_FAMILY_LABELS.other).map((row) => toPaid(row)), "Pay by role")}
      note={[filters.role_family !== "all" ? "Every role is shown, so the one you picked can be compared: it is in bold." : "", filterNote("salary-by-role-family", filters, { roleFamilyIsShown: true }) ?? ""].join(" ").trim() || undefined}
      className={className}
    >
      <PayRows years={years} rows={rows} />
    </ChartCard>
  );
}

function LevelCard({ filters, years, className }: CardProps) {
  const ranked = ranking("salary-by-seniority", filters, (row) => text(row.seniority));
  const rows = SENIORITY_ORDER.flatMap((level) => ranked.filter((entry) => entry.key === level)).map((entry) => toPay(entry, SENIORITY_LABELS[entry.key] ?? entry.key));
  const level = (name: string) => ranked.find((entry) => entry.key === name);
  return (
    <ChartCard
      metric={metrics["salary-by-seniority"]}
      title={levelMovesTitle(levelsOf(filters)) ?? levelStepTitle(level("senior")?.now ?? null, level("staff_plus")?.now ?? null, Math.min(num(level("senior")?.row.roles_with_pay), num(level("staff_plus")?.row.roles_with_pay)))}
      note={["Salaries from every country are counted together, and a level with few salaries moves easily.", filterNote("salary-by-seniority", filters) ?? ""].join(" ").trim()}
      className={className}
    >
      <PayRows years={years} rows={rows} dense />
    </ChartCard>
  );
}

function ScopeCard({ filters, years, className }: CardProps) {
  const ranked = ranking("salary-by-scope", filters, (row) => text(row.work_scope));
  const rows = SCOPES.flatMap((scope) => ranked.filter((entry) => entry.key === scope)).map((entry) => ({ scope: entry.key, row: toPay(entry, SCOPE_SHORT[entry.key] ?? entry.key, entry.key === filters.scope, SCOPE_LABELS[entry.key]) }));
  const paid = (scope: string) => rows.filter((entry) => entry.scope === scope).map((entry) => toPaid(entry.row))[0];
  return (
    <ChartCard
      metric={metrics["salary-by-scope"]}
      title={scopeGapTitle(paid("onsite_or_hybrid"), paid("remote_worldwide")) ?? payExtremesTitle(rows.map((entry) => ({ label: SCOPE_LABELS[entry.scope] ?? entry.scope, median: entry.row.mid || null, count: entry.row.count })), "Pay by work mode", false)}
      note={[filters.scope !== "all" ? "Every work mode is shown, so the one you picked can be compared: it is in bold." : "", filterNote("salary-by-scope", filters, { scopeIsShown: true }) ?? ""].join(" ").trim() || undefined}
      className={className}
    >
      <PayRows years={years} rows={rows.map((entry) => entry.row)} dense />
    </ChartCard>
  );
}

/** The 12 technologies with the most salaries, highest median first. */
function TechnologyCard({ filters, years, className }: CardProps) {
  const rows = ranking("salary-by-technology", filters, (row) => text(row.technology))
    .sort((a, b) => num(a.row.rank) - num(b.row.rank))
    .slice(0, 12)
    .sort((a, b) => (b.now ?? 0) - (a.now ?? 0) || num(a.row.rank) - num(b.row.rank))
    .map((entry) => toPay(entry, entry.key));
  return (
    <ChartCard
      metric={metrics["salary-by-technology"]}
      title={topPaidTitle(rows.map((row) => toPaid(row)), "Pay by technology")}
      line="Roles that name each technology. The 12 with the most salaries, highest pay first."
      note={filterNote("salary-by-technology", filters)}
      className={className}
    >
      <PayRows years={years} rows={rows} />
    </ChartCard>
  );
}

/** Pay by the country a role is tied to: the levels and roles above mix every country. */
function CountryCard({ filters, years, className }: CardProps) {
  const ranked = ranking("salary-by-country", filters, (row) => text(row.country))
    .filter((entry) => num(entry.row.roles_with_pay) >= ENOUGH_SALARIES)
    .sort((a, b) => num(b.row.roles_with_pay) - num(a.row.roles_with_pay))
    .slice(0, 6);
  return (
    <ChartCard
      metric={metrics["salary-by-country"]}
      title={countryPayTitle(ranked.map((entry) => toPaid(toPay(entry, placeInSentence(entry.key)))))}
      line={`Roles tied to a place in each country. Countries with ${ENOUGH_SALARIES} salaries or more.`}
      note={filterNote("salary-by-country", filters)}
      className={className}
    >
      {ranked.length === 0 ? <Empty>No country has {ENOUGH_SALARIES} salaries here. Try a wider role.</Empty> : <PayRows years={years} rows={ranked.map((entry) => toPay(entry, placeName(entry.key)))} dense />}
    </ChartCard>
  );
}

/** How many roles give a salary figure, month by month. */
function StatedCard({ filters, years, className }: CardProps) {
  const stated = yearShare("salary-transparency", filters, "with_pay", "roles");
  return (
    <ChartCard
      metric={metrics["salary-transparency"]}
      title={reachedTitle(stated, stated.monthly, "Roles that show the pay", payShownTitle(stated))}
      line="Share of each month's roles that name a salary."
      className={className}
      figure={
        <Figure value={percent(stated.now)} caption={`of ${years.now} roles | ${percent(stated.before)} in ${years.before}`}>
          <Delta value={stated.points} kind="points" tone={toneOf(stated.points, true)} against={years.before} />
        </Figure>
      }
    >
      <YearLines years={years} months={MONTH_NAMES} values={stated.monthly} />
    </ChartCard>
  );
}
