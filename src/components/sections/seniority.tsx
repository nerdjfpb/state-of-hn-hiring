/**
 * Levels, company stage and industry: which levels are hired, and how hiring
 * differs by funding stage and by what the company does. This year against
 * last year.
 *
 * Two things here are easy to draw wrong, so each has its rule:
 *
 *   No level     About half of the roles name no level. As a bar it would be
 *                twice as long as the next one and press the others flat. So
 *                the bars of the first card are the levels a post does name,
 *                and "No level stated" is a line of its own under them, with
 *                its numbers and no bar. The black card then looks at the
 *                roles that name a level only (share of those roles), so the
 *                two cards do not say the same thing twice.
 *   No stage     Four job posts in five name no funding stage. As shares of
 *                all posts the stages would be bars of 1% to 4%. So the stage
 *                card is the posts that name a stage, by stage, and it says
 *                how few those are.
 *
 * An industry is different: nearly every post has one, so its card stays a
 * share of all job posts.
 */
import { share } from "@/components/charts/format";
import { ChartCard } from "@/components/tally/chart-card";
import { Delta } from "@/components/tally/chip";
import { Ledger } from "@/components/tally/ledger";
import { PairRows } from "@/components/tally/pair-bars";
import { ShiftRows } from "@/components/tally/shift-rows";
import { num, text, type Row } from "@/lib/dashboard/data";
import { key } from "@/lib/dashboard/emphasis";
import type { Filters } from "@/lib/dashboard/filters";
import { juniorTitle, levelsHeadline, stageTitle, topGroupTitle, topThreeTitle } from "@/lib/dashboard/findings";
import { INDUSTRY_LABELS, SENIORITY_LABELS, SENIORITY_ORDER, STAGE_LABELS, STAGE_ORDER } from "@/lib/dashboard/labels";
import { pointsOf, shareHeadline, yearPair, yearRows, yearShare } from "@/lib/dashboard/years";
import { metrics, type MetricId } from "@/lib/metrics/files";
import { count, percent, TopicPage, type CardProps } from "./topic-page";

/** The levels a post can name. "Not stated" is not one of them: it has a line of its own under the bars of the first card. */
const NAMED_LEVELS = SENIORITY_ORDER.filter((level) => level !== "not_stated");
/** The roles that name a level, in one row of the saved file. */
const namingALevel = (row: Row): number => num(row.roles) - num(row.not_stated);
/** Under this many job posts, a share of them is printed as two counts and not as a percent. */
const FEW_POSTS = 20;
/** How many industries the card lists. */
const TOP_INDUSTRIES = 10;

/** The headline for a role and a work mode. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function levelsPageHeadline(filters: Filters): string {
  const years = yearPair();
  const none = yearShare("seniority", filters, "not_stated", "roles");
  const senior = yearShare("seniority", filters, "senior", namingALevel);
  return levelsHeadline(none, senior, years.now, key) ?? shareHeadline(yearShare("seniority", filters, "senior", "roles"), "roles were senior level", `Levels, ${years.now} against ${years.before}`);
}

export function SeniorityPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const card = { filters, years };
  return (
    <TopicPage
      section="seniority"
      filters={filters}
      title={levelsPageHeadline(filters)}
      line="The level each role asks for, and who is hiring: by funding stage and by industry."
    >
      <LevelsCard {...card} className="lg:col-span-7" />
      <LevelLedger {...card} className="lg:col-span-5" />
      <StageCard {...card} className="lg:col-span-6" />
      <IndustryCard {...card} className="lg:col-span-6" />
    </TopicPage>
  );
}

/** The share of all roles whose post names each level, and under the bars the share that names none. */
function LevelsCard({ filters, years, className }: CardProps) {
  const none = yearShare("seniority", filters, "not_stated", "roles");
  const rows = NAMED_LEVELS.map((level) => {
    const figure = yearShare("seniority", filters, level, "roles");
    return { label: SENIORITY_LABELS[level], now: figure.now, before: figure.before, aside: <Delta value={figure.points} kind="points" against={years.before} /> };
  });
  return (
    <ChartCard
      metric={metrics["seniority"]}
      title={juniorTitle(yearShare("seniority", filters, "junior", "roles"))}
      line="Share of all roles. A role open to two levels counts in both."
      className={className}
    >
      <PairRows years={years} rows={rows} kind="percent" />
      {none.now !== null && (
        <p className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-line pt-4 text-[13px] leading-tight text-ink-2">
          <span>
            <span className="text-ink">{SENIORITY_LABELS.not_stated}</span>
            <span className="num">
              {" "}
              | <span className="font-medium text-ink">{percent(none.now)}</span> of {years.now} roles{none.before !== null && `, ${percent(none.before)} in ${years.before}`}
            </span>
          </span>
          <Delta value={none.points} kind="points" against={years.before} />
        </p>
      )}
    </ChartCard>
  );
}

/** Three levels in large numbers, as shares of the roles that name a level. One scale, so 3% does not look like 57%. */
function LevelLedger({ filters, years, className }: CardProps) {
  const none = yearShare("seniority", filters, "not_stated", "roles");
  const level = (label: string, column: string) => {
    const figure = yearShare("seniority", filters, column, namingALevel);
    return { label, now: figure.now, before: figure.before, kind: "percent" as const, change: "points" as const };
  };
  return (
    <Ledger
      years={years}
      title="Levels at a glance"
      line={`Share of the roles that name a level${none.now === null ? "" : `. The other ${percent(none.now)} name none`}.`}
      scale="shared"
      className={className}
      rows={[level("Senior", "senior"), level("Staff and above", "staff_plus"), level("Junior", "junior")]}
    />
  );
}

/** The job posts of each group (a funding stage, an industry) in the two years, and the posts that name no group. */
function grouped(id: MetricId, column: string, filters: Filters) {
  const rows = yearRows(id, filters);
  const posts = (side: Row[], group: string) => num(side.find((row) => row[column] === group)?.job_posts);
  const sum = (side: Row[]) => side.reduce((total, row) => total + num(row.job_posts), 0);
  const all = { now: sum(rows.now), before: sum(rows.before) };
  const unstated = { now: posts(rows.now, "not_stated"), before: posts(rows.before, "not_stated") };
  return {
    all,
    unstated,
    stated: { now: all.now - unstated.now, before: all.before - unstated.before },
    /** The groups that have a job post in either year. */
    groups: [...new Set([...rows.now, ...rows.before].map((row) => text(row[column])))].filter((group) => group !== "not_stated"),
    posts: (group: string) => ({ now: posts(rows.now, group), before: posts(rows.before, group) }),
  };
}

/** The job posts that name a funding stage, by stage: shares of those posts, not of all posts. */
function StageCard({ filters, years, className }: CardProps) {
  const data = grouped("funding-stage", "funding_stage", filters);
  const shifts = STAGE_ORDER.filter((stage) => data.groups.includes(stage)).map((stage) => {
    const posts = data.posts(stage);
    const figure = { now: share(posts.now, data.stated.now), before: share(posts.before, data.stated.before) };
    return { key: stage, label: STAGE_LABELS[stage], ...figure, points: pointsOf(figure) };
  });
  const naming = { now: share(data.stated.now, data.all.now), before: share(data.stated.before, data.all.before) };
  return (
    <ChartCard
      metric={metrics["funding-stage"]}
      title={stageTitle(shifts, data.stated.now)}
      line={`Share of the job posts that name a stage: ${count(data.stated.now)} of ${count(data.all.now)} in ${years.now}.`}
      note={
        naming.now === null
          ? undefined
          : data.all.now < FEW_POSTS
            ? // A percent of a handful of posts says nothing: the two counts are in the line above.
              `The other ${count(data.unstated.now)} name no stage and are left out of this card.`
            : `${naming.now < 50 ? "Only " : ""}${percent(naming.now)} of ${years.now} job posts name a stage${naming.before === null ? "" : ` (${percent(naming.before)} in ${years.before})`}. The other ${count(data.unstated.now)} are left out of this card.`
      }
      className={className}
    >
      <ShiftRows years={years} rows={shifts} labels="wide" empty="No job post here names a funding stage. Try a wider role or work mode." />
    </ChartCard>
  );
}

/** Job posts by what the company does, as shares of each year's job posts: the largest industries of this year. */
function IndustryCard({ filters, years, className }: CardProps) {
  const data = grouped("industry", "industry", filters);
  const shifts = data.groups
    .map((industry) => {
      const posts = data.posts(industry);
      const figure = { now: share(posts.now, data.all.now), before: share(posts.before, data.all.before) };
      return { label: INDUSTRY_LABELS[industry] ?? industry, ...figure, points: pointsOf(figure) };
    })
    .sort((a, b) => (b.now ?? 0) - (a.now ?? 0))
    .slice(0, TOP_INDUSTRIES);
  return (
    <ChartCard
      metric={metrics["industry"]}
      title={topThreeTitle(shifts, data.all.now) ?? topGroupTitle(shifts, data.all.now)}
      line={`Share of each year's job posts. The ${TOP_INDUSTRIES} largest industries of ${years.now}.`}
      note={data.unstated.now > 0 ? `${count(data.unstated.now)} of ${count(data.all.now)} job posts in ${years.now} do not say what the company does. They count in the total and have no row.` : undefined}
      className={className}
    >
      <ShiftRows years={years} rows={shifts} labels="wide" />
    </ChartCard>
  );
}
