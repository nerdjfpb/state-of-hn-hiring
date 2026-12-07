/**
 * Fun facts: what the posts say that fits no other page. This year against
 * last year, like every chart page, but with no filters: these are facts
 * about the whole thread, and cut by role most of them would be a handful of
 * posts.
 *
 *   the words     a plain search of the posts for a fixed list of words. The
 *                 two cards show the words whose share of job posts moved
 *                 most. It is not the model's reading, and each card says so.
 *   the pay top   the highest figure a post names for a role, in bands. A
 *                 role listed month after month counts once here: one company
 *                 repeating a $750K role would fill the top band alone.
 *   the years     the number of years of experience asked for, of the roles
 *                 that name a number at all (about one in ten).
 *   the length    a post that shows the pay against one that does not, on the
 *                 one inverse card of the page.
 *   how to apply  a link, an email address, both or neither.
 *
 * A rule for the whole page: a fact is here only when no other page shows it.
 * What each card draws, and its title, is worked out in lib/dashboard/facts.ts.
 */
import { ChartCard } from "@/components/tally/chart-card";
import { Delta, YearKey } from "@/components/tally/chip";
import { Frame, PageHead } from "@/components/tally/frame";
import { Ledger } from "@/components/tally/ledger";
import { PairRows } from "@/components/tally/pair-bars";
import { ShiftRows } from "@/components/tally/shift-rows";
import { Figure } from "@/components/tally/surface";
import { Toolbar } from "@/components/tally/toolbar";
import { key } from "@/lib/dashboard/emphasis";
import { applyTitle, applyWays, factsHeadline, goneWords, lengthTitle, payTops, payTopTitle, postLength, wordMoves, wordShares, wordTitle, yearsAsked, yearsTitle, type WordShare } from "@/lib/dashboard/facts";
import type { YearPair } from "@/lib/dashboard/figures";
import { soFar, yearPair, yearsLine } from "@/lib/dashboard/years";
import { metrics, type MetricId } from "@/lib/metrics/files";
import { sliceMetric } from "@/lib/metrics/metric";
import { count, percent, usd } from "./topic-page";

/** The name of the tab in tally/frame.tsx. */
const TAB = "fun-facts";

/** How many words each of the two word cards lists. */
const WORDS_LISTED = 8;

/** The rows of a saved file for each of the two years. Every file of this page is saved once per year. */
function rowsOf(id: MetricId, years: YearPair) {
  const of = (year: string) => sliceMetric(metrics[id], { period: year });
  return { now: of(years.now), before: of(years.before) };
}

interface CardProps {
  years: YearPair;
  className?: string;
}

/** The headline of the page. The page and its link preview picture (components/site/previews.ts) both call this, so they say the same. */
export function factsPageHeadline(): string {
  const years = yearPair();
  const saved = rowsOf("post-words", years);
  return factsHeadline(wordMoves(wordShares(saved.now, saved.before), WORDS_LISTED).rising, years, key);
}

export function FactsPage() {
  const years = yearPair();
  const saved = rowsOf("post-words", years);
  const words = wordShares(saved.now, saved.before);
  const moves = wordMoves(words, WORDS_LISTED);
  const gone = goneWords(words)[0];
  const card = { years };
  return (
    <Frame active={TAB}>
      <PageHead title={factsPageHeadline()} line="The words job posts use, how high pay goes, years of experience asked for, and how teams ask you to apply." />

      <Toolbar lead={<YearKey now={years.now} before={years.before} />}>
        <span className="pr-3 text-[13px] text-ink-2">{yearsLine()}</span>
      </Toolbar>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <WordsCard {...card} moves={moves.rising} direction="rising" note={`The ${moves.rising.length} that gained most, of ${words.length} words and phrases searched for. A word needs 20 job posts in one of the two years to be listed.`} className="lg:col-span-6" />
        <WordsCard
          {...card}
          moves={moves.falling}
          direction="falling"
          note={gone ? `“${gone.word}” was in ${count(gone.count.before)} job posts in ${years.before} and is in none in ${years.now}${soFar()}.` : undefined}
          className="lg:col-span-6"
        />
        <PayTopsCard {...card} className="lg:col-span-7" />
        <YearsCard {...card} className="lg:col-span-5" />
        <LengthLedger {...card} className="lg:col-span-5" />
        <ApplyCard {...card} className="lg:col-span-7" />
      </div>
    </Frame>
  );
}

/** The words whose share of job posts moved most, up or down. Ranked by the change, so the change is the number read first. */
function WordsCard({ years, moves, direction, note, className }: CardProps & { moves: WordShare[]; direction: "rising" | "falling"; note?: string }) {
  return (
    <ChartCard metric={metrics["post-words"]} title={wordTitle(moves, direction, years.now)} line="Share of job posts that contain the word. A plain search of the text." note={note} className={className}>
      <ShiftRows
        years={years}
        rows={moves.map((word) => ({ label: word.word, now: word.now, before: word.before, points: word.points }))}
        labels="wide"
        by="change"
        empty={`No word ${direction === "rising" ? "gained" : "lost"} ground in ${years.now}.`}
      />
    </ChartCard>
  );
}

/** The highest pay figure a post names for a role, in bands, with the share of the top band as the figure of the card. */
function PayTopsCard({ years, className }: CardProps) {
  const saved = rowsOf("pay-range-tops", years);
  const tops = payTops(saved.now, saved.before);
  const highest = tops.highest.now === null ? undefined : `The highest figure of ${years.now}${soFar()} is ${usd(tops.highest.now)}${tops.highest.before === null ? "" : `. In ${years.before} it was ${usd(tops.highest.before)}`}.`;
  return (
    <ChartCard
      metric={metrics["pay-range-tops"]}
      title={payTopTitle(tops.top, years)}
      line="Roles by the highest pay figure their post names, in US dollars a year."
      figure={
        <Figure value={percent(tops.top.now)} caption={`of the ${key(count(tops.of.now))} roles that name a pay figure in ${years.now} go up to ${tops.top.label} | a role listed in several months counts once`}>
          <Delta value={tops.top.points} kind="points" against={years.before} />
        </Figure>
      }
      note={highest}
      className={className}
    >
      <ShiftRows years={years} rows={tops.bands.map((band) => ({ label: band.label, now: band.now, before: band.before, points: band.points }))} labels="wide" empty="No role here names a pay figure in dollars." />
    </ChartCard>
  );
}

/** The years of experience asked for, as shares of the roles that name a number. */
function YearsCard({ years, className }: CardProps) {
  const saved = rowsOf("experience-asked", years);
  const asked = yearsAsked(saved.now, saved.before);
  const naming = asked.naming;
  return (
    <ChartCard
      metric={metrics["experience-asked"]}
      title={yearsTitle(asked)}
      line={`Share of the roles that name a number of years: ${count(naming.count.now)} of ${count(naming.of.now)} in ${years.now}.`}
      note={`“5+ years” counts as 5. The other ${count(naming.of.now - naming.count.now)} roles of ${years.now} name no number and are left out of this card.`}
      className={className}
    >
      <ShiftRows years={years} rows={naming.count.now === 0 ? [] : asked.groups.map((group) => ({ label: group.label, now: group.now, before: group.before, points: group.points }))} labels="wide" empty="No role here names a number of years." />
    </ChartCard>
  );
}

/** The length of a post that shows the pay and of one that does not: two large numbers, on the one inverse card of the page. */
function LengthLedger({ years, className }: CardProps) {
  const saved = rowsOf("post-length", years);
  const length = postLength(saved.now, saved.before);
  const ends = length.shortest === null || length.longest === null ? "" : ` The shortest of ${years.now} has ${count(length.shortest)} words, the longest ${count(length.longest)}.`;
  return (
    <Ledger
      years={years}
      title={lengthTitle(length)}
      line={`Median length of a job post, in words.${ends}`}
      scale="shared"
      className={className}
      rows={[
        { label: "Words in a post that shows the pay", now: length.withPay.now, before: length.withPay.before, kind: "count" },
        { label: "Words in a post that shows no pay", now: length.without.now, before: length.without.before, kind: "count" },
      ]}
    />
  );
}

/** How a job post asks you to apply: a link, an email address, both or neither. */
function ApplyCard({ years, className }: CardProps) {
  const saved = rowsOf("how-to-apply", years);
  const apply = applyWays(saved.now, saved.before);
  return (
    <ChartCard metric={metrics["how-to-apply"]} title={applyTitle(apply.email, years)} line="Share of each year's job posts, by the way to apply they give." className={className}>
      <PairRows years={years} rows={apply.ways.map((way) => ({ label: way.label, now: way.now, before: way.before, aside: <Delta value={way.points} kind="points" against={years.before} /> }))} kind="percent" />
    </ChartCard>
  );
}
