/**
 * AI in the job posts: how much of the hiring is AI work, and how many posts
 * expect you to work with AI tools. This year against last year.
 */
import { formatValue, share } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { ChartCard } from "@/components/tally/chart-card";
import { Delta } from "@/components/tally/chip";
import { Ledger } from "@/components/tally/ledger";
import { stagger } from "@/components/tally/motion";
import { PairRows } from "@/components/tally/pair-bars";
import { ShiftRows } from "@/components/tally/shift-rows";
import { SplitBar } from "@/components/tally/split-bar";
import { Empty, Figure } from "@/components/tally/surface";
import { YearLines } from "@/components/tally/year-lines";
import { filterNote, num, numOrNull, text, type Row } from "@/lib/dashboard/data";
import { key } from "@/lib/dashboard/emphasis";
import { MONTH_NAMES, type Filters } from "@/lib/dashboard/filters";
import { aiCompanyTitle, aiHeadline, aiProfileTitle, aiToolsTitle, blockTitle, kindsTitle, sameStackTitle, withinYearTitle } from "@/lib/dashboard/findings";
import { AI_SIGNAL_IN_SENTENCE, AI_SIGNAL_LABELS, AI_SIGNAL_ORDER, AI_SIGNAL_SHORT } from "@/lib/dashboard/labels";
import { payChange, pointsOf, shareHeadline, total, yearPair, yearRanking, yearRows, yearSeries, yearShare } from "@/lib/dashboard/years";
import { metrics } from "@/lib/metrics/files";
import { KindLines } from "./ai-pickers";
import { count, percent, TopicPage, usd, type CardProps } from "./topic-page";

const talksAboutTools = (row: Row) => num(row.required) + num(row.mentioned);

/** The column of each kind of role in the monthly counts. */
const SIGNAL_COLUMNS: Record<string, string> = { applied_ai: "applied_ai", core_ml: "core_ml", ai_product_only: "ai_product_only", none: "no_ai" };

/** The shade of each kind in the bar of four parts: AI work in orange, the rest in grey. */
const SIGNAL_FILLS: Record<string, string> = {
  applied_ai: "bg-accent",
  core_ml: "bg-[color-mix(in_srgb,var(--accent)_42%,var(--sheet))]",
  ai_product_only: "bg-[color-mix(in_srgb,var(--ink-2)_45%,var(--sheet))]",
  none: "bg-[color-mix(in_srgb,var(--ink-2)_18%,var(--sheet))]",
};

/** What a role of each kind is, after "of 2026 roles are". */
const SIGNAL_WHAT: Record<string, string> = { applied_ai: "applied AI work", core_ml: "core ML work", ai_product_only: "other work at an AI company", none: "work with no AI in it" };

/** A move of this many points or more gets a chip in the stack card. */
const A_CLEAR_MOVE = 3;

const kindShare = (filters: Filters, kind: string) => yearShare("ai-signal", filters, SIGNAL_COLUMNS[kind], "roles");

/** The headline for a role and a work mode. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function aiPageHeadline(filters: Filters): string {
  const years = yearPair();
  const tools = yearShare("ai-tool-use", filters, talksAboutTools, "job_posts");
  return aiHeadline(tools, kindShare(filters, "none"), key) ?? shareHeadline(tools, "job posts mentioned AI tools", `AI in the job posts, ${years.now} against ${years.before}`);
}

export function AiPage({ filters }: { filters: Filters }) {
  const years = yearPair();
  const card = { filters, years };
  return (
    <TopicPage
      section="ai"
      filters={filters}
      title={aiPageHeadline(filters)}
      line="Two things to tell apart: roles that build AI, and job posts that expect you to work with AI tools. A role is tied to AI when it is AI work, or its company is an AI company."
    >
      <ToolsCard {...card} className="lg:col-span-7" />
      <AiLedger {...card} className="lg:col-span-5" />
      <SignalCard {...card} className="lg:col-span-5" />
      <KindsCard {...card} className="lg:col-span-7" />
      <ProfileCard {...card} className="lg:col-span-6" />
      <BlocksCard {...card} className="lg:col-span-6" />
      <SignalTechnologiesCard {...card} className="lg:col-span-12" />
    </TopicPage>
  );
}

/** Job posts that ask for AI tools or mention them. The title is about the two halves of this year: the page headline already has the year against last year. */
function ToolsCard({ filters, years, className }: CardProps) {
  const all = yearShare("ai-tool-use", filters, talksAboutTools, "job_posts");
  const asked = yearShare("ai-tool-use", filters, "required", "job_posts");
  const mentioned = yearShare("ai-tool-use", filters, "mentioned", "job_posts");
  const [named, posts] = [yearSeries("ai-tool-use", filters, talksAboutTools).now, yearSeries("ai-tool-use", filters, "job_posts").now];
  const half = (from: number) => ({ named: total(named.slice(from, from + 6)), posts: total(posts.slice(from, from + 6)) });
  const [first, second] = [half(0), half(6)];
  return (
    <ChartCard
      metric={metrics["ai-tool-use"]}
      title={withinYearTitle(share(first.named, first.posts), share(second.named, second.posts), Math.min(first.posts, second.posts), "AI tool mentions", years.now, aiToolsTitle(all))}
      line="Posts that expect AI coding tools, or say the team uses them."
      className={className}
      figure={
        <Figure value={percent(all.now)} caption={`of ${years.now} job posts | ${percent(all.before)} in ${years.before}`}>
          <Delta value={all.points} kind="points" against={years.before} />
        </Figure>
      }
    >
      <YearLines years={years} months={MONTH_NAMES} values={all.monthly} />
      <div className="mt-5">
        <PairRows
          years={years}
          kind="percent"
          rows={[
            { label: "Expected of you", now: asked.now, before: asked.before, aside: <Delta value={asked.points} kind="points" against={years.before} /> },
            { label: "Mentioned: the team uses them, or welcomes them", now: mentioned.now, before: mentioned.before, aside: <Delta value={mentioned.points} kind="points" against={years.before} /> },
          ]}
        />
      </div>
    </ChartCard>
  );
}

/** AI in three numbers, on one scale: roles that are AI work, roles tied to AI, and job posts that expect AI tools. */
function AiLedger({ filters, years, className }: CardProps) {
  const row = (label: string, figure: { now: number | null; before: number | null }) => ({ label, now: figure.now, before: figure.before, kind: "percent" as const, change: "points" as const });
  const work = yearShare("ai-signal", filters, (entry) => num(entry.applied_ai) + num(entry.core_ml), "roles");
  const tied = yearShare("ai-signal", filters, (entry) => num(entry.roles) - num(entry.no_ai), "roles");
  return (
    <Ledger
      years={years}
      title="AI at a glance"
      line={`Roles that build AI, and job posts that expect AI tools. ${years.now} against ${years.before}.`}
      scale="shared"
      className={className}
      rows={[row("Roles that are AI work: applied AI or core ML", work), row("Roles tied to AI: AI work, or an AI company", tied), row("Job posts that expect AI tools of you", yearShare("ai-tool-use", filters, "required", "job_posts"))]}
    />
  );
}

/** Every role is one of four kinds: one bar cut in four, then each kind against last year. */
function SignalCard({ filters, years, className }: CardProps) {
  const kinds = AI_SIGNAL_ORDER.map((kind) => ({ kind, figure: kindShare(filters, kind) }));
  const none = kinds.find((entry) => entry.kind === "none")?.figure;
  const tied = none && none.now !== null && none.before !== null ? { now: 100 - none.now, before: 100 - none.before } : null;
  return (
    <ChartCard
      metric={metrics["ai-signal"]}
      title={aiCompanyTitle(kindShare(filters, "ai_product_only"), "How much AI is in the role")}
      line={tied ? `Share of roles. ${percent(tied.now)} are tied to AI, against ${percent(tied.before)} in ${years.before}.` : "Share of roles. Every role is one of these four."}
      className={className}
    >
      <SplitBar list={false} unit={`of ${years.now} roles`} parts={kinds.map((entry) => ({ label: AI_SIGNAL_LABELS[entry.kind], value: entry.figure.now, fill: SIGNAL_FILLS[entry.kind], detail: `${percent(entry.figure.before)} in ${years.before}` }))} />
      <div className="mt-5">
        <PairRows years={years} kind="percent" rows={kinds.map((entry) => ({ label: AI_SIGNAL_LABELS[entry.kind], now: entry.figure.now, before: entry.figure.before, aside: <Delta value={entry.figure.points} kind="points" against={years.before} /> }))} />
      </div>
    </ChartCard>
  );
}

/** Each kind of role month by month. The reader picks the kind. */
function KindsCard({ filters, years, className }: CardProps) {
  const kinds = AI_SIGNAL_ORDER.map((kind) => {
    const figure = kindShare(filters, kind);
    return { key: kind, short: AI_SIGNAL_SHORT[kind], what: SIGNAL_WHAT[kind], now: figure.now, before: figure.before, points: figure.points, monthly: figure.monthly };
  });
  return (
    <ChartCard metric={metrics["ai-signal"]} title={kindsTitle(kindShare(filters, "applied_ai"), kindShare(filters, "core_ml"), "Each kind of role by month")} line="Share of each month's roles. Pick a kind of role." className={className}>
      <KindLines key={`${filters.role_family}/${filters.scope}`} years={years} months={MONTH_NAMES} kinds={kinds} />
    </ChartCard>
  );
}

const PROFILE_COLUMNS = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,11.5rem)_8.5rem_minmax(0,1fr)]";

/** What each kind of role pays, and how many of its roles can be worked remotely. */
function ProfileCard({ filters, years, className }: CardProps) {
  const rows = yearRows("ai-signal-profile", filters);
  const of = (side: Row[], kind: string) => side.find((row) => row.ai_signal === kind);
  const kinds = AI_SIGNAL_ORDER.flatMap((kind) => {
    const [now, before] = [of(rows.now, kind), of(rows.before, kind)];
    if (!now) return [];
    const remote = { now: share(num(now.remote_roles), num(now.roles)), before: before ? share(num(before.remote_roles), num(before.roles)) : null };
    return [{ kind, roles: num(now.roles), salaries: num(now.roles_with_pay), median: numOrNull(now.median_usd), medianBefore: numOrNull(before?.median_usd), remote, points: pointsOf(remote) }];
  });
  return (
    <ChartCard
      metric={metrics["ai-signal-profile"]}
      title={aiProfileTitle(kinds.map((entry) => ({ label: AI_SIGNAL_IN_SENTENCE[entry.kind], median: entry.median, salaries: entry.salaries, remote: entry.remote.now, roles: entry.roles })), "Pay and remote work in AI roles")}
      line={`Median pay of the salaries named, and the share of roles open to remote work. ${years.now}.`}
      note={filterNote("ai-signal-profile", filters)}
      className={className}
    >
      {kinds.length === 0 ? (
        <Empty>No roles here. Try a wider role.</Empty>
      ) : (
        <div>
          <div className={`${PROFILE_COLUMNS} mb-2 hidden text-xs text-ink-2 sm:grid`} aria-hidden>
            <span />
            <span>Median yearly pay</span>
            <span>Open to remote work</span>
          </div>
          <ul className="flex flex-col">
            {kinds.map((entry, position) => {
              const change = payChange(entry.median, entry.medianBefore);
              return (
                <li
                  key={entry.kind}
                  className={`${PROFILE_COLUMNS} -mx-2 rounded-xl px-2 py-2.5 data-[active]:bg-well`}
                  data-tip={tip({
                    title: AI_SIGNAL_LABELS[entry.kind],
                    rows: [
                      { mark: "solid", label: `median pay, ${years.now}`, value: formatValue(entry.median, "usd") },
                      { mark: "hatch", label: `median pay, ${years.before}`, value: formatValue(entry.medianBefore, "usd") },
                      { mark: "solid", label: `open to remote work, ${years.now}`, value: formatValue(entry.remote.now, "percent") },
                      { mark: "hatch", label: `open to remote work, ${years.before}`, value: formatValue(entry.remote.before, "percent") },
                    ],
                    note: `${count(entry.salaries)} salaries and ${count(entry.roles)} roles in ${years.now}`,
                  })}
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] leading-tight text-ink">{AI_SIGNAL_LABELS[entry.kind]}</span>
                    <span className="num block text-[11px] leading-tight text-ink-2">{count(entry.salaries)} salaries</span>
                  </span>
                  <span className="flex items-center justify-end gap-2 sm:justify-start">
                    <span className="num text-[15px] font-medium text-ink">{usd(entry.median)}</span>
                    {change !== null && <Delta value={change} kind="percent" against={years.before} />}
                  </span>
                  <span className="col-span-2 flex items-center gap-2.5 sm:col-span-1">
                    <span className="block flex-1 rounded-r-mark bg-well">
                      <span className="draw-right block h-2.5 rounded-r-mark bg-accent" style={{ width: `${Math.min(100, entry.remote.now ?? 0)}%`, minWidth: entry.remote.now ? 2 : 0, ...stagger(position, kinds.length) }} />
                    </span>
                    <span className="num w-11 text-right text-[13px] font-medium text-ink">{percent(entry.remote.now)}</span>
                    <span className="hidden w-[4.75rem] justify-end sm:flex">{entry.points === null ? null : <Delta value={entry.points} kind="points" against={years.before} />}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

/** The AI building blocks, libraries and providers that job posts name. */
function BlocksCard({ filters, years, className }: CardProps) {
  const posts = yearSeries("monthly-volume", filters, "job_posts");
  const rows = yearRanking("ai-building-blocks", filters, (row) => text(row.technology), (row) => share(num(row.job_posts), num(row.of_job_posts)))
    .sort((a, b) => (b.now ?? 0) - (a.now ?? 0))
    .slice(0, 8)
    .map((entry) => ({ label: entry.key, now: entry.now, before: entry.before, points: pointsOf(entry) }));
  return (
    <ChartCard
      metric={metrics["ai-building-blocks"]}
      title={blockTitle(rows, total(posts.now), "AI building blocks in job posts")}
      line={`Share of ${years.now} job posts that name each building block, library or provider.`}
      className={className}
    >
      <ShiftRows years={years} rows={rows} empty="No job post names an AI building block here. Try a wider role or work mode." />
    </ChartCard>
  );
}

/** The technologies named most for each kind of role. Each column says how many job posts it stands on. */
function SignalTechnologiesCard({ filters, years, className }: CardProps) {
  const ranked = yearRanking("ai-signal-technologies", filters, (row) => `${text(row.ai_signal)}|${text(row.technology)}`, (row) => share(num(row.job_posts), num(row.of_job_posts)));
  const top = Math.max(0, ...ranked.flatMap((entry) => [entry.now ?? 0, entry.before ?? 0]));
  const of = (kind: string) => ranked.filter((entry) => entry.row.ai_signal === kind).sort((a, b) => num(a.row.rank) - num(b.row.rank)).slice(0, 5);
  const names = (kind: string) => of(kind).map((entry) => text(entry.row.technology));
  return (
    <ChartCard
      metric={metrics["ai-signal-technologies"]}
      title={sameStackTitle(names("applied_ai"), names("none"), "The stack of each kind of AI role")}
      line="Technologies named most in job posts with each kind of role."
      note={["A share is of every job post with that kind of role, also the posts that name no technology.", filterNote("ai-signal-technologies", filters) ?? ""].join(" ").trim()}
      className={className}
    >
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        {AI_SIGNAL_ORDER.map((kind) => {
          const rows = of(kind);
          return (
            <div key={kind}>
              <h4 className="mb-1 text-xs text-ink-2">
                <span className="block font-medium text-ink">{AI_SIGNAL_LABELS[kind]}</span>
                {rows[0] && <span className="num">{count(num(rows[0].row.of_job_posts))} job posts</span>}
              </h4>
              <PairRows
                years={years}
                kind="percent"
                top={top}
                rows={rows.map((entry) => {
                  const points = pointsOf(entry);
                  return { label: text(entry.row.technology), now: entry.now, before: entry.before, aside: points !== null && Math.abs(points) >= A_CLEAR_MOVE ? <Delta value={points} kind="points" against={years.before} /> : undefined };
                })}
              />
            </div>
          );
        })}
      </div>
    </ChartCard>
  );
}
