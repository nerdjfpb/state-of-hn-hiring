/**
 * The first page of the site, in the Tally look: this year against last year.
 *
 * The page answers one question, "how did this year go against last year?",
 * at three sizes:
 *   the headline      the answer as a sentence, worked out from the data
 *   the first row     job posts month by month, and the year in three numbers
 *   the cards below   what changed inside the posts: AI tools, pay, remote work, the stack, the levels
 *   the last card     the way to the skill gap page
 *
 * The title of a card is its finding ("Hiring slowed sharply after June") and
 * the line under it says what is counted (src/lib/dashboard/findings.ts).
 *
 * Every figure is worked out from the saved metric files for the active role
 * and work mode (src/lib/dashboard/years.ts). Nothing is typed in.
 */
import { formatValue } from "@/components/charts/format";
import { ChartCard } from "@/components/tally/chart-card";
import { key } from "@/lib/dashboard/emphasis";
import { Delta, toneOf } from "@/components/tally/chip";
import { Ledger } from "@/components/tally/ledger";
import { PairRows } from "@/components/tally/pair-bars";
import { ShiftRows } from "@/components/tally/shift-rows";
import { Empty, Figure } from "@/components/tally/surface";
import { WafflePair } from "@/components/tally/waffle";
import { YearColumns } from "@/components/tally/year-columns";
import { YearLines } from "@/components/tally/year-lines";
import { filterNote, num } from "@/lib/dashboard/data";
import { MONTH_NAMES, OVERVIEW, sectionHref, type Filters } from "@/lib/dashboard/filters";
import { aiToolsTitle, halvesTitle, juniorTitle, payShownLine, payShownTitle, stackTitle, worldwideTitle } from "@/lib/dashboard/findings";
import { SENIORITY_LABELS, SENIORITY_ORDER } from "@/lib/dashboard/labels";
import { hiringHeadline, hiringSubject, medianPay, openMonth, stackMoves, total, yearPair, yearSeries, yearShare, yearsLine } from "@/lib/dashboard/years";
import { metrics } from "@/lib/metrics/files";
import { SkillBanner } from "./skill-banner";
import { TopicPage, type CardProps } from "./topic-page";

const count = (value: number | null) => formatValue(value, "count");
const percent = (value: number | null) => formatValue(value, "percent");

/** "down from" 3,957, "up from" 2,900: how this year's count stands to last year's. */
const against = (now: number, before: number) => (now < before ? "down from" : now > before ? "up from" : "the same as");

/** A chart page for the same filters. */
const pageHref = (section: string, filters: Filters) => sectionHref(section, { ...filters, period: "all" });

export function OverviewPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const open = openMonth();
  const card = { filters, years };

  return (
    <TopicPage
      section={OVERVIEW.id}
      filters={filters}
      title={hiringHeadline(filters)}
      line={`${key(count(total(posts.now)))} job posts in ${years.now}${open ? ` so far (up to ${open.readUpTo})` : ""}, ${against(total(posts.now), total(posts.before))} ${key(count(total(posts.before)))} in ${years.before}. Every monthly “Who is hiring?” thread on Hacker News, read post by post.`}
    >
      <HiringCard {...card} className="lg:col-span-8" />
      <YearLedger {...card} className="lg:col-span-4" />
      <AiToolsCard {...card} className="lg:col-span-5" />
      <PayStatedCard {...card} className="lg:col-span-4" />
      <WorldwideCard {...card} className="lg:col-span-3" />
      <StackCard {...card} className="lg:col-span-7" />
      <LevelsCard {...card} className="lg:col-span-5" />
      <SkillBanner years={years} className="lg:col-span-12" />
    </TopicPage>
  );
}

/** Job posts in each month of this year beside the same month of last year. */
function HiringCard({ filters, years, className }: CardProps) {
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  return (
    <ChartCard
      metric={metrics["monthly-volume"]}
      title={halvesTitle(posts, hiringSubject(filters, true))}
      line={`Monthly job posts in ${years.now} beside the same month of ${years.before}.`}
      className={className}
      more={{ href: pageHref("year", filters), label: "See every month" }}
    >
      <YearColumns years={years} months={MONTH_NAMES} values={posts} upIsGood open={openMonth()?.position} />
    </ChartCard>
  );
}

/** The whole year in three numbers, on the one inverse card of the page. */
function YearLedger({ filters, years, className }: CardProps) {
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const roles = yearSeries("monthly-volume", filters, "roles");
  return (
    <Ledger
      years={years}
      title={`${years.now} at a glance`}
      line={yearsLine()}
      className={className}
      rows={[
        { label: "Job posts", now: total(posts.now), before: total(posts.before), kind: "count", upIsGood: true },
        { label: "Roles on offer", now: total(roles.now), before: total(roles.before), kind: "count", upIsGood: true },
        { label: "Median yearly pay", now: medianPay(filters, years.now).median, before: medianPay(filters, years.before).median, kind: "usd", upIsGood: true },
      ]}
    />
  );
}

/** How many job posts ask for AI coding tools or mention them, month by month. */
function AiToolsCard({ filters, years, className }: CardProps) {
  const share = yearShare("ai-tool-use", filters, (row) => num(row.required) + num(row.mentioned), "job_posts");
  return (
    <ChartCard
      metric={metrics["ai-tool-use"]}
      title={aiToolsTitle(share)}
      line="Share of job posts that expect AI coding tools, or say the team uses them."
      className={className}
      figure={
        <Figure value={percent(share.now)} caption={`of ${years.now} job posts | ${percent(share.before)} in ${years.before}`}>
          <Delta value={share.points} kind="points" against={years.before} />
        </Figure>
      }
      more={{ href: pageHref("ai", filters), label: "See AI" }}
    >
      <YearLines years={years} months={MONTH_NAMES} values={share.monthly} />
    </ChartCard>
  );
}

/** How many roles say what they pay, as "out of every 100". */
function PayStatedCard({ filters, years, className }: CardProps) {
  const share = yearShare("salary-transparency", filters, "with_pay", "roles");
  return (
    <ChartCard
      metric={metrics["salary-transparency"]}
      title={payShownTitle(share)}
      line={payShownLine(share, years)}
      className={className}
      figure={
        <Figure value={percent(share.now)} caption={`of ${years.now} roles | ${percent(share.before)} in ${years.before}`}>
          <Delta value={share.points} kind="points" tone={toneOf(share.points, true)} against={years.before} />
        </Figure>
      }
      more={{ href: pageHref("pay", filters), label: "See pay" }}
    >
      <WafflePair years={years} now={share.now} before={share.before} of="roles" />
    </ChartCard>
  );
}

/** Where a remote role lets you live: anywhere, one region, or not said. */
function WorldwideCard({ filters, years, className }: CardProps) {
  const worldwide = yearShare("remote-scope", filters, "worldwide", "remote_roles");
  const restricted = yearShare("remote-scope", filters, "restricted", "remote_roles");
  const notStated = yearShare("remote-scope", filters, "region_not_stated", "remote_roles");
  const rows = [
    { label: "Anywhere in the world", ...worldwide },
    { label: "One country or region", ...restricted },
    { label: "Does not say", ...notStated },
  ];
  return (
    <ChartCard
      metric={metrics["remote-scope"]}
      title={worldwideTitle(worldwide)}
      line="Where a remote role lets you live."
      className={className}
      note={filterNote("remote-scope", filters)}
      figure={
        <Figure value={percent(worldwide.now)} caption={`of ${years.now} remote roles | ${percent(worldwide.before)} in ${years.before}`}>
          <Delta value={worldwide.points} kind="points" tone={toneOf(worldwide.points, true)} against={years.before} />
        </Figure>
      }
      more={{ href: pageHref("work", filters), label: "See remote" }}
    >
      <PairRows years={years} rows={rows} kind="percent" />
    </ChartCard>
  );
}

/** The technologies whose share of job posts moved most between the two years. */
function StackCard({ filters, years, className }: CardProps) {
  const { rising, falling } = stackMoves(filters);
  const top = Math.max(0, ...[...rising, ...falling].flatMap((move) => [move.now, move.before]));
  const rows = (moves: typeof rising) => moves.map((move) => ({ label: move.technology, now: move.now, before: move.before, points: move.points }));
  return (
    <ChartCard
      metric={metrics["technology-trend"]}
      title={stackTitle(rising, falling)}
      line={`The biggest gains and losses in share of job posts, against ${years.before}.`}
      className={className}
      more={{ href: pageHref("tech", filters), label: "See technology" }}
    >
      {rising.length + falling.length === 0 ? (
        <Empty>Not enough job posts to rank technologies. Try a wider role or work mode.</Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <h4 className="mb-1 text-xs text-ink-2">Up in {years.now}</h4>
            <ShiftRows years={years} rows={rows(rising)} top={top} />
          </div>
          <div>
            <h4 className="mb-1 text-xs text-ink-2">Down in {years.now}</h4>
            <ShiftRows years={years} rows={rows(falling)} top={top} />
          </div>
        </div>
      )}
    </ChartCard>
  );
}

/**
 * The level each role asks for. The work mode card that stood here is on the
 * Remote page; the overview already has a remote card. No large figure: the
 * title and the Junior row give it, and the card stays as tall as the stack
 * card beside it.
 */
function LevelsCard({ filters, years, className }: CardProps) {
  const junior = yearShare("seniority", filters, "junior", "roles");
  const rows = SENIORITY_ORDER.map((level) => {
    const figure = yearShare("seniority", filters, level, "roles");
    return { label: SENIORITY_LABELS[level], now: figure.now, before: figure.before };
  });
  return (
    <ChartCard
      metric={metrics["seniority"]}
      title={juniorTitle(junior)}
      line="Share of roles at each level, as the post names it."
      className={className}
      more={{ href: pageHref("seniority", filters), label: "See levels" }}
    >
      <PairRows years={years} rows={rows} kind="percent" />
    </ChartCard>
  );
}
