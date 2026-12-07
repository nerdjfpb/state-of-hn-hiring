/**
 * Technology: what is asked for, what gained and lost ground between the two
 * years, and what is asked for together. One card lets the reader pick a
 * technology; the page ends with the way to the skill gap page.
 */
import { share } from "@/components/charts/format";
import { ChartCard } from "@/components/tally/chart-card";
import { Ledger } from "@/components/tally/ledger";
import { ShiftRows } from "@/components/tally/shift-rows";
import { SoloRows } from "@/components/tally/solo-rows";
import { filterNote, num, numOrNull, text, type Row } from "@/lib/dashboard/data";
import { MONTH_NAMES, type Filters } from "@/lib/dashboard/filters";
import { STAGE_LABELS, STAGE_ORDER } from "@/lib/dashboard/labels";
import { pointsOf, stackMoves, stackSeries, total, yearPair, yearRanking, yearRows, yearSeries } from "@/lib/dashboard/years";
import { metricIndex, metrics } from "@/lib/metrics/files";
import { metricRows, sliceMetric } from "@/lib/metrics/metric";
import { SkillBanner } from "./skill-banner";
import { TechnologyExplorer } from "./technology-pickers";
import { key } from "@/lib/dashboard/emphasis";
import { movesTitle, pairsTitle, stagePairTitle, stillLeadTitle } from "@/lib/dashboard/findings";
import { count, TopicPage, type CardProps } from "./topic-page";

/** The headline for a role and a work mode. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function techHeadline(filters: Filters): string {
  const years = yearPair();
  const { rising } = stackMoves(filters, 1);
  return rising[0] ? `${key(rising[0].technology)} gained the most ground in ${years.now}` : `Technology, ${years.now} against ${years.before}`;
}

export function TechPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const card = { filters, years };
  return (
    <TopicPage
      section="tech"
      filters={filters}
      title={techHeadline(filters)}
      line="What job posts ask for, and how that changed. A post names several technologies, so the shares add up to more than 100%."
    >
      <TopCard {...card} className="lg:col-span-7" />
      <StackLedger {...card} className="lg:col-span-5" />
      <MovedCard {...card} direction="rising" className="lg:col-span-6" />
      <MovedCard {...card} direction="falling" className="lg:col-span-6" />
      <ExploreCard {...card} className="lg:col-span-12" />
      <PairsCard {...card} className="lg:col-span-5" />
      <StageCard {...card} className="lg:col-span-7" />
      <SkillBanner years={years} className="lg:col-span-12" />
    </TopicPage>
  );
}

/** The twelve technologies named in the most job posts this year. */
function TopCard({ filters, years, className }: CardProps) {
  const rows = stackSeries(filters)
    .filter((entry) => entry.posts.now > 0)
    .slice(0, 12)
    .map((entry) => ({ label: entry.technology, now: entry.now, before: entry.before, points: entry.points }));
  return (
    <ChartCard
      metric={metrics["technology-trend"]}
      title={stillLeadTitle(rows, total(yearSeries("monthly-volume", filters, "job_posts").now), "The 12 most wanted")}
      line={`Share of ${years.now} job posts that name each technology. The 12 most named.`}
      className={className}
    >
      <ShiftRows years={years} rows={rows} />
    </ChartCard>
  );
}

/** The whole stack in three numbers, on the inverse card: how many technologies are named, how many a post names, and the one that rose most. */
function StackLedger({ filters, years, className }: CardProps) {
  const breadth = yearRows("technology-breadth", filters);
  const all = sliceMetric(metrics["technology-breadth"], { role_family: filters.role_family, scope: filters.scope, period: "all" })[0];
  // An average over fewer than 20 job posts says nothing.
  const perPost = (row: Row | undefined) => (row && num(row.posts_naming_any) >= 20 ? num(row.names_given) / num(row.posts_naming_any) : null);
  const [rise] = stackMoves(filters, 1).rising;
  return (
    <Ledger
      years={years}
      title="The stack in numbers"
      line={all ? `${count(num(all.technologies))} different technologies are named across both years.` : `${years.now} against ${years.before}.`}
      className={className}
      rows={[
        { label: "Different technologies named", now: numOrNull(breadth.now[0]?.technologies), before: numOrNull(breadth.before[0]?.technologies), kind: "count" },
        { label: "Technologies in a job post that names any", now: perPost(breadth.now[0]), before: perPost(breadth.before[0]), kind: "ratio" },
        ...(rise ? [{ label: `Rose the most: ${rise.technology}`, now: rise.now, before: rise.before, kind: "percent" as const, change: "points" as const }] : []),
      ]}
    />
  );
}

/** The eight technologies whose share rose most, or fell most. */
function MovedCard({ filters, years, className, direction }: CardProps & { direction: "rising" | "falling" }) {
  const moves = stackMoves(filters, 8)[direction];
  return (
    <ChartCard metric={metrics["technology-trend"]} title={movesTitle(moves, direction, years.now)} line="Share of job posts. Ranked by the change in points." className={className}>
      <ShiftRows years={years} by="change" rows={moves.map((move) => ({ label: move.technology, now: move.now, before: move.before, points: move.points }))} empty="Not enough job posts to rank technologies. Try a wider role or work mode." />
    </ChartCard>
  );
}

/** One technology, picked by the reader: its share month by month in the two years, and what the same job posts also name. */
function ExploreCard({ filters, years, className }: CardProps) {
  const technologies = stackSeries(filters).map((entry) => ({ name: entry.technology, now: entry.now, before: entry.before, points: entry.points, monthly: entry.monthly }));
  // The partners are worked out for all months and for the newest twelve. The newest twelve are used when they are exactly this year.
  const range = metricIndex.periods.find((entry) => entry.period === "last_12");
  const thisYear = range?.first_month === `${years.now}-01` && range.last_month === `${years.now}-12`;
  const rows = sliceMetric(metrics["technology-partners"], { period: thisYear ? "last_12" : "all" });
  const names = [...new Set(rows.map((row) => text(row.technology)))];
  return (
    <ChartCard
      metric={metrics["technology-trend"]}
      title="Explore any technology"
      line={thisYear ? `Its share of job posts by month, and what the same ${years.now} posts also name.` : "Its share of job posts by month, and what the same posts also name."}
      className={className}
    >
      <TechnologyExplorer
        key={`${filters.role_family}/${filters.scope}`}
        years={years}
        months={MONTH_NAMES}
        technologies={technologies}
        tone={thisYear ? "now" : "plain"}
        partnersNote={filterNote("technology-partners", filters)?.replace("This chart does", "This list does")}
        partners={names.map((name) => {
          const own = rows.filter((row) => row.technology === name);
          return { name, job_posts: num(own[0]?.technology_job_posts), partners: own.slice(0, 10).map((row) => ({ name: text(row.with_technology), together: num(row.together_job_posts), pct: num(row.together_pct) })) };
        })}
      />
    </ChartCard>
  );
}

/** The pairs of technologies named for the same role most often. */
function PairsCard({ filters, years, className }: CardProps) {
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const whole = { now: total(posts.now), before: total(posts.before) };
  const ranked = yearRanking("technology-pairs", filters, (row) => `${text(row.technology)}|${text(row.with_technology)}`, (row) => num(row.job_posts))
    .sort((a, b) => num(a.row.rank) - num(b.row.rank))
    .slice(0, 10);
  const rows = ranked.map((entry) => {
    const figure = { now: share(entry.now ?? 0, whole.now), before: entry.before === null ? null : share(entry.before, whole.before) };
    return { label: `${text(entry.row.technology)} + ${text(entry.row.with_technology)}`, ...figure, points: pointsOf(figure) };
  });
  return (
    <ChartCard
      metric={metrics["technology-pairs"]}
      title={pairsTitle(ranked.map((entry) => [text(entry.row.technology), text(entry.row.with_technology)]), "Common pairs")}
      line={`Share of ${years.now} job posts that name both. The 10 most common pairs.`}
      className={className}
    >
      <ShiftRows years={years} rows={rows} labels="wide" />
    </ChartCard>
  );
}

/** A stage with fewer job posts than this is left out: three of its posts would be a tenth of it. */
const ENOUGH_FOR_A_STAGE = 25;

/** The most common pairs at each funding stage, over every month in the data. Each stage says how many job posts it stands on. */
function StageCard({ filters, years, className }: CardProps) {
  const rows = metricRows(metrics["technology-pairs-by-stage"]);
  const percentOf = (row: (typeof rows)[number]) => share(num(row.job_posts), num(row.of_job_posts));
  const stages = STAGE_ORDER.filter((stage) => stage !== "not_stated")
    .map((stage) => ({ stage, rows: rows.filter((row) => row.funding_stage === stage).sort((a, b) => num(a.rank) - num(b.rank)) }))
    .filter((entry) => entry.rows.length > 0)
    .map((entry) => ({ ...entry, posts: num(entry.rows[0].of_job_posts) }));
  const shown = stages.filter((entry) => entry.posts >= ENOUGH_FOR_A_STAGE);
  const small = stages.filter((entry) => entry.posts < ENOUGH_FOR_A_STAGE);
  const pair = (row: (typeof rows)[number]) => `${text(row.technology)} + ${text(row.with_technology)}`;
  const top = Math.max(0, ...shown.flatMap((entry) => entry.rows.slice(0, 3).map((row) => percentOf(row) ?? 0)));
  return (
    <ChartCard
      metric={metrics["technology-pairs-by-stage"]}
      title={stagePairTitle(shown.map((entry) => pair(entry.rows[0])), "Pairs by company stage")}
      line={`Share of each stage's job posts that name both. ${years.before} and ${years.now} together.`}
      note={[small.length > 0 ? `Too few job posts to show: ${small.map((entry) => `${STAGE_LABELS[entry.stage]} (${entry.posts})`).join(", ")}.` : "", filterNote("technology-pairs-by-stage", filters) ?? ""].join(" ").trim() || undefined}
      className={className}
    >
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {shown.map((entry) => (
          <div key={entry.stage}>
            <h4 className="mb-1 flex items-baseline justify-between gap-2 text-xs text-ink-2">
              <span className="font-medium text-ink">{STAGE_LABELS[entry.stage]}</span>
              <span className="num">{count(entry.posts)} job posts</span>
            </h4>
            <SoloRows
              kind="percent"
              tone="plain"
              top={top}
              track
              unit={`of job posts from ${STAGE_LABELS[entry.stage].toLowerCase()} companies`}
              rows={entry.rows.slice(0, 3).map((row) => ({ label: pair(row), value: percentOf(row), detail: `${num(row.job_posts)} of ${count(entry.posts)} job posts name both` }))}
            />
          </div>
        ))}
      </div>
    </ChartCard>
  );
}
