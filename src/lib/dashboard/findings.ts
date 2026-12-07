/**
 * The finding of a card, as its title.
 *
 * A card on the overview says what its chart shows ("Hiring slowed sharply
 * after June"), not only what it counts ("Job posts by month"). A reader who
 * only scans the titles still leaves with the findings.
 *
 * Each title is worked out here from the same figures the chart draws, so it
 * follows the data and the active role and work mode. When the figures say too
 * little, the title falls back to the plain name of the chart. No title is
 * typed in with a number in it.
 *
 * Nothing here reads a file: the figures are passed in.
 */
import { changePercent, payChange, shownUsd, type YearFigure, type YearPair, type YearSeries } from "./figures";

/** Under this many (job posts, roles) in a year, a share or a change is noise and the title stays plain. */
const ENOUGH = 20;

/** A share of something in each of the two years, in percent, with how many it is a share of. */
export interface SharedFigure extends YearFigure {
  of: { now: number; before: number };
}

const known = (share: SharedFigure): share is SharedFigure & { now: number; before: number } => share.now !== null && share.before !== null && Math.min(share.of.now, share.of.before) >= ENOUGH;

/** A ratio in plain words: 4.7 is "nearly 5×", 2.3 is "over 2×", 3.05 is "3×". */
export function timesWords(ratio: number): string {
  const whole = Math.floor(ratio);
  const rest = ratio - whole;
  if (rest <= 0.1) return `${whole}×`;
  if (rest < 0.6) return `over ${whole}×`;
  if (rest < 0.9) return `nearly ${whole + 1}×`;
  return `${whole + 1}×`;
}

/**
 * The month chart: how the second half of the year went against the first.
 * "Hiring slowed sharply after June" when the change against last year is at
 * least 10 points worse from July on (20 for "sharply"). A half needs three
 * months that both years have.
 */
export function halvesTitle(posts: YearSeries, subject: string): string {
  const plain = "Job posts by month";
  const half = (from: number): number | null => {
    const shared = [0, 1, 2, 3, 4, 5].map((offset) => from + offset).filter((position) => posts.now[position] !== null && posts.before[position] !== null);
    const sum = (side: "now" | "before") => shared.reduce((all, position) => all + (posts[side][position] ?? 0), 0);
    return shared.length >= 3 && sum("before") >= ENOUGH ? changePercent(sum("now"), sum("before")) : null;
  };
  const [first, second] = [half(0), half(6)];
  if (first === null || second === null) return plain;
  const gap = second - first;
  if (gap <= -10 && second <= -3) return `${subject} slowed ${gap <= -20 ? "sharply " : ""}after June`;
  if (gap >= 10 && second >= 3) return `${subject} picked up after June`;
  return plain;
}

/** The AI tools card: "AI tool mentions grew nearly 5×", from the share of job posts in each year. */
export function aiToolsTitle(share: SharedFigure): string {
  const plain = "AI tools in job posts";
  if (!known(share)) return plain;
  const points = share.now - share.before;
  if (points >= 1 && share.before > 0 && share.now / share.before >= 1.6) return `AI tool mentions grew ${timesWords(share.now / share.before)}`;
  if (points >= 1) return "AI tool mentions rose";
  if (points <= -1) return "AI tool mentions fell";
  return plain;
}

/** The pay card: whether more roles name a salary than last year. A move of under one point is no move. */
export function payShownTitle(share: SharedFigure): string {
  if (!known(share)) return "Roles that show the pay";
  const points = share.now - share.before;
  return points >= 1 ? "More roles now show the pay" : points <= -1 ? "Fewer roles show the pay" : "Roles that show the pay";
}

/** The line of the pay card: "26 in 100 roles named a salary in 2026, up from 21 in 2025." */
export function payShownLine(share: SharedFigure, years: YearPair): string {
  if (!known(share)) return "How many of every 100 roles name a salary.";
  const [now, before] = [Math.round(share.now), Math.round(share.before)];
  const against = now === before ? `the same as in ${years.before}` : `${now > before ? "up" : "down"} from ${before} in ${years.before}`;
  return `${now} in 100 roles named a salary in ${years.now}, ${against}.`;
}

/** The remote card: "Only 1 in 10 remote roles is worldwide". Above one in three the share is said as "40 in 100". */
export function worldwideTitle(share: SharedFigure): string {
  const plain = "Remote from anywhere";
  if (share.now === null || share.now <= 0 || share.of.now < ENOUGH) return plain;
  const every = Math.round(100 / share.now);
  return every >= 3 ? `Only 1 in ${every} remote roles is worldwide` : `${Math.round(share.now)} in 100 remote roles are worldwide`;
}

/** The stack card: the technology that gained the most share of job posts, and the one that lost the most. */
export function stackTitle(rising: { technology: string }[], falling: { technology: string }[]): string {
  if (rising.length > 0 && falling.length > 0) return `${rising[0].technology} rose most, ${falling[0].technology} fell most`;
  if (rising.length > 0) return `${rising[0].technology} rose most`;
  if (falling.length > 0) return `${falling[0].technology} fell most`;
  return "What moved in the stack";
}

/** The levels card: "Only 2 in 100 roles ask for a junior". From five in 100 up, the "only" is dropped. */
export function juniorTitle(share: SharedFigure): string {
  if (share.now === null || share.of.now < ENOUGH) return "Roles by level";
  const count = Math.round(share.now);
  if (count < 1) return "Almost no role asks for a junior";
  if (count === 1) return "Only 1 in 100 roles asks for a junior";
  return `${share.now < 5 ? "Only " : ""}${count} in 100 roles ask for a junior`;
}

// ---- The Year page ----

export const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * The change chart: the month after which this year stayed on one side of last
 * year. "Every month after May was below 2025" needs a run of three months or
 * more to the end of the year, counted over the months both years have.
 */
export function turnTitle(posts: YearSeries, years: YearPair): string {
  const plain = "Change by month";
  const shared = posts.now.flatMap((now, position) => {
    const before = posts.before[position];
    return now !== null && before !== null ? [{ position, now, before }] : [];
  });
  if (shared.length < 3 || shared.reduce((sum, month) => sum + month.before, 0) < ENOUGH) return plain;
  const below = (month: { now: number; before: number }) => month.now < month.before;
  const above = (month: { now: number; before: number }) => month.now > month.before;
  if (shared.every(below)) return `Every month was below ${years.before}`;
  if (shared.every(above)) return `Every month was above ${years.before}`;
  const side = below(shared[shared.length - 1]) ? below : above;
  // The months at the end of the year that are all on the side of the last one.
  let start = shared.length - 1;
  if (!side(shared[start])) return plain;
  while (start > 0 && side(shared[start - 1])) start--;
  if (shared.length - start < 3) return plain;
  return `Every month after ${MONTHS_FULL[shared[start - 1].position]} was ${side === below ? "below" : "above"} ${years.before}`;
}

/** One half of the year added up over the months both years have: `from` is 0 for January to June, 6 for July to December. */
export function halfTotals(series: YearSeries, from: number): YearFigure {
  const shared = [0, 1, 2, 3, 4, 5].map((offset) => from + offset).filter((position) => series.now[position] !== null && series.before[position] !== null);
  if (shared.length === 0) return { now: null, before: null };
  const sum = (side: "now" | "before") => shared.reduce((all, position) => all + (series[side][position] ?? 0), 0);
  return { now: sum("now"), before: sum("before") };
}

/** The two halves as a title, from the change of each in percent: "Down 5% to June, down 34% after". */
export function halvesChangeTitle(first: number | null, second: number | null): string {
  if (first === null || second === null) return "The two halves of the year";
  const words = (change: number) => (Math.abs(change) < 0.5 ? "flat" : `${change < 0 ? "down" : "up"} ${Math.round(Math.abs(change))}%`);
  const sentence = `${words(first)} to June, ${words(second)} after`;
  return sentence[0].toUpperCase() + sentence.slice(1);
}

/** A calendar month over many years: how far it usually is from its year's average, and in how many years it was below it. */
export interface SeasonMonth {
  /** "January" */
  name: string;
  /** Percent against the average month of its year. */
  value: number;
  yearsBelow: number;
  years: number;
}

/** A real seasonal dip: below its year's average in three years of four or more, and by 5% or more on average. */
export const isDip = (month: SeasonMonth): boolean => month.years > 0 && month.yearsBelow / month.years >= 0.75 && month.value <= -5;

/** The seasons card: "January and September are the slow months", when one or two months are real dips. */
export function seasonTitle(months: SeasonMonth[]): string {
  const dips = months.filter(isDip);
  if (dips.length === 1) return `${dips[0].name} is the slow month`;
  if (dips.length === 2) return `${dips[0].name} and ${dips[1].name} are the slow months`;
  return "Slow months, busy months";
}

/** A part of a whole as a plain fraction when it is close to one: 0.36 is "a third". Otherwise "41%". */
export function fractionWords(ratio: number): string {
  const near: [number, string][] = [
    [1 / 4, "a quarter"],
    [1 / 3, "a third"],
    [1 / 2, "half"],
    [2 / 3, "two thirds"],
    [3 / 4, "three quarters"],
  ];
  const hit = near.find(([value]) => Math.abs(ratio - value) <= 0.04);
  return hit ? hit[1] : `${Math.round(ratio * 100)}%`;
}

/**
 * The long view: this year's average thread against the average thread of the
 * largest year. "A 2026 thread is a third the size of 2021's". Undefined (the
 * card keeps its plain title) when this year is the largest, or close to it.
 */
export function threadSizeTitle(averages: { year: string; average: number }[], thisYear: string): string | undefined {
  const now = averages.find((entry) => entry.year === thisYear);
  const peak = averages.filter((entry) => entry.year !== thisYear).reduce<{ year: string; average: number } | undefined>((best, entry) => (!best || entry.average > best.average ? entry : best), undefined);
  if (!now || !peak || peak.average <= 0) return undefined;
  const ratio = now.average / peak.average;
  return ratio < 0.9 ? `A ${thisYear} thread is ${fractionWords(ratio)} the size of ${peak.year}'s` : undefined;
}

/** Who came back: "63% of 2025's companies posted again within a year". */
export function backTitle(share: number | null, years: YearPair): string | undefined {
  return share === null ? undefined : `${Math.round(share)}% of ${years.before}'s companies posted again within a year`;
}

/** The same role a year on: "271 roles were listed again a year later". */
export function rolesBackTitle(count: number): string | undefined {
  return count >= 2 ? `${count.toLocaleString("en-US")} roles were listed again a year later` : undefined;
}

// ---- Shares in plain words (Market, Remote) ----

/** A share in plain words, as so many in ten: 62.9% is "over 6 in 10", 28.3% is "nearly 3 in 10", 70.2% is "7 in 10". */
export function inTen(share: number): string {
  const whole = Math.floor(share / 10);
  const rest = share / 10 - whole;
  if (rest <= 0.1) return `${whole} in 10`;
  if (rest < 0.6) return `over ${whole} in 10`;
  if (rest < 0.9) return `nearly ${whole + 1} in 10`;
  return `${whole + 1} in 10`;
}

/** The first letter of a sentence as a capital: "over 6 in 10" is "Over 6 in 10". */
export const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

// ---- The Remote page ----

/** The lowest and the highest month of a year, as whole percents: "47–55%". "–" when the year has no month. */
export function monthRange(values: (number | null)[]): string {
  const known = values.filter((value): value is number => value !== null);
  return known.length > 0 ? `${Math.round(Math.min(...known))}–${Math.round(Math.max(...known))}%` : "–";
}

/**
 * The month chart of a share that did not move: "Remote roles stayed near 50%
 * all year", when every month is within 5 points of the nearest ten to the
 * year's share. Six months are needed, and enough roles.
 */
export function steadyTitle(share: SharedFigure, monthly: (number | null)[], subject: string, plain: string): string {
  const known = monthly.filter((value): value is number => value !== null);
  if (share.now === null || share.of.now < ENOUGH * 12 || known.length < 6) return plain;
  const near = Math.round(share.now / 10) * 10;
  return known.every((value) => Math.abs(value - near) <= 5) ? `${subject} stayed near ${near}% all year` : plain;
}

/** The first place of a ranking: its share in percent, how many it is a share of, and its name as it reads in a sentence ("the United States"). */
export interface TopPlace {
  share: number | null;
  of: number;
  name: string;
}

/** Remote roles limited to a region: "Two thirds of limited remote roles name the United States". */
export function regionTitle(top: TopPlace | undefined): string | undefined {
  if (!top || top.share === null || top.of < ENOUGH || top.share < 20) return undefined;
  return `${capital(fractionWords(top.share / 100))} of limited remote roles name ${top.name}`;
}

/** The countries: "48% of all roles are tied to the United States". The share is of all roles, with a place or without. */
export function countryTitle(top: TopPlace | undefined): string | undefined {
  if (!top || top.share === null || top.of < ENOUGH || top.share < 10) return undefined;
  return `${Math.round(top.share)}% of all roles are tied to ${top.name}`;
}

/**
 * The cities: "San Francisco and New York are far ahead of every other city",
 * when the second city has at least twice the share of the third. When only
 * the first stands out that far, it is named alone.
 */
export function cityTitle(cities: { name: string; share: number | null }[], of: number): string | undefined {
  const [first, second, third] = cities;
  if (!first || !second || !third || of < ENOUGH || first.share === null || second.share === null || third.share === null) return undefined;
  if (second.share >= 2 * third.share) return `${first.name} and ${second.name} are far ahead of every other city`;
  if (first.share >= 2 * second.share) return `${first.name} is far ahead of every other city`;
  return undefined;
}

/** The visa card, from the share of roles that rule a visa out: "Roles that rule out a visa doubled in 2026". */
export function visaTitle(refuses: SharedFigure, years: YearPair): string {
  const plain = "Visa sponsorship";
  if (!known(refuses)) return plain;
  const points = refuses.now - refuses.before;
  if (points >= 1 && refuses.before > 0 && refuses.now / refuses.before >= 1.6) {
    const times = timesWords(refuses.now / refuses.before);
    const grew = times === "2×" ? "doubled" : times === "over 2×" ? "more than doubled" : times === "3×" ? "tripled" : `grew ${times}`;
    return `Roles that rule out a visa ${grew} in ${years.now}`;
  }
  if (points >= 1) return `More roles rule out a visa in ${years.now}`;
  if (points <= -1) return `Fewer roles rule out a visa in ${years.now}`;
  return plain;
}

/** Remote work by kind of role: "Sales and marketing roles are the most remote, AI and ML the least". A kind of role needs 100 roles in each year to be named. */
export function remoteByRoleTitle(rows: { label: string; now: number | null; of: { now: number; before: number } }[]): string {
  const plain = "Remote work by kind of role";
  const counted = rows.filter((row): row is typeof row & { now: number } => row.now !== null && Math.min(row.of.now, row.of.before) >= 100).sort((a, b) => b.now - a.now);
  if (counted.length < 3) return plain;
  const [most, least] = [counted[0], counted[counted.length - 1]];
  return most.now - least.now >= 10 ? `${most.label} roles are the most remote, ${least.label} the least` : plain;
}

// ---- Pay, Technology, AI, Levels ----

/** The quarter chart: "Median pay was above 2025 in 3 of 4 quarters". Three quarters that both years have are needed, and all of them but one must agree. */
export function quartersTitle(quarters: YearFigure[], years: YearPair): string {
  const plain = "Median pay by quarter";
  const shared = quarters.filter((quarter): quarter is { now: number; before: number } => quarter.now !== null && quarter.before !== null);
  if (shared.length < 3) return plain;
  const above = shared.filter((quarter) => quarter.now > quarter.before).length;
  const below = shared.filter((quarter) => quarter.now < quarter.before).length;
  const said = (count: number) => (count === shared.length ? (count === 4 ? "every quarter" : `all ${count} quarters`) : `${count} of ${shared.length} quarters`);
  if (above >= shared.length - 1) return `Median pay was above ${years.before} in ${said(above)}`;
  if (below >= shared.length - 1) return `Median pay was below ${years.before} in ${said(below)}`;
  return plain;
}

/** "Sales and marketing" inside a sentence is "sales and marketing"; "AI and ML" stays as it is. */
const inside = (label: string): string => (/^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label);

/**
 * A pay ranking: "Engineering management pays the most, sales and marketing
 * the least". Three medians are needed, and the top one must be 5% above the
 * bottom one. A median of fewer than 20 salaries is left out: it moves too
 * easily to be named. `both` false names the top only, for labels that do not
 * read well in the middle of a sentence ("Remote, worldwide").
 */
export function payExtremesTitle(rows: { label: string; median: number | null; count: number }[], plain: string, both = true): string {
  const known = rows.filter((row): row is { label: string; median: number; count: number } => row.median !== null && row.median > 0 && row.count >= ENOUGH).sort((a, b) => b.median - a.median);
  if (known.length < 3) return plain;
  const [top, bottom] = [known[0], known[known.length - 1]];
  if (top.median < bottom.median * 1.05) return plain;
  return both ? `${top.label} pays the most, ${inside(bottom.label)} the least` : `${top.label} roles pay the most`;
}

/** Pay by level: "Staff and above pay $45K more than senior roles", from the two medians. `salaries` is the smaller number of salaries behind the two. */
export function levelStepTitle(senior: number | null, staff: number | null, salaries: number): string | undefined {
  if (senior === null || staff === null || salaries < ENOUGH || staff - senior < 1000) return undefined;
  return `Staff and above pay $${Math.round((staff - senior) / 1000)}K more than senior roles`;
}

/** The most named technologies: "Python and TypeScript are each in a quarter of job posts", or the first one alone with its share. */
export function mostWantedTitle(rows: { label: string; now: number | null }[], posts: number, plain: string): string {
  const [first, second] = rows;
  if (!first || first.now === null || posts < ENOUGH) return plain;
  const part = fractionWords(first.now / 100);
  if (second && second.now !== null && !part.endsWith("%") && fractionWords(second.now / 100) === part) return `${first.label} and ${second.label} are each in ${part} of job posts`;
  return `${first.label} is the most wanted, in ${Math.round(first.now)}% of job posts`;
}

/** Roles with no AI in them, at a company that is not an AI company: "Only 4 in 10 roles have no AI in them". Said only under half. */
export function noAiTitle(none: SharedFigure): string {
  const plain = "How much AI is in the role";
  if (none.now === null || none.of.now < ENOUGH || none.now >= 50) return plain;
  const words = inTen(none.now);
  return `${/^\d/.test(words) ? `Only ${words}` : capital(words)} roles have no AI in them`;
}

/** A share of roles that moved by a point or more: "Applied AI roles rose to 13% of roles". */
export function shareMoveTitle(share: SharedFigure, subject: string, plain: string): string {
  if (!known(share)) return plain;
  const points = share.now - share.before;
  if (Math.abs(points) < 1) return plain;
  return `${subject} ${points > 0 ? "rose" : "fell"} to ${Math.round(share.now)}% of roles`;
}

/** The group with the most job posts: "AI and ML companies post the most". "Other" is never named. */
export function topGroupTitle(rows: { label: string; now: number | null }[], posts: number): string | undefined {
  const [top] = rows;
  if (!top || top.now === null || posts < ENOUGH || top.label === "Other") return undefined;
  return `${top.label} companies post the most`;
}

// ---- Pay, second pass ----

/** Names in a sentence: "A", "A and B", "A, B and C". A name with "and" in it ("AI and ML") gets a comma before the last "and". */
export function listWords(names: string[]): string {
  if (names.length <= 1) return names.join("");
  const comma = names.length > 2 && names.some((name) => name.includes(" and "));
  return `${names.slice(0, -1).join(", ")}${comma ? "," : ""} and ${names[names.length - 1]}`;
}

/** A dollar amount as the site prints it: "$185K". */
const dollars = (value: number): string => `$${Math.round(value / 1000)}K`;

/** One row of a pay chart: its name, this year's median, and the salaries behind it in each year. */
export interface PaidRow {
  label: string;
  median: number | null;
  before?: number | null;
  count: number;
  countBefore?: number;
}

const paid = (rows: PaidRow[]) => rows.filter((row): row is PaidRow & { median: number } => row.median !== null && row.median > 0 && row.count >= ENOUGH);

/**
 * The page headline for pay: "Median pay rose to $185K, with staff roles up
 * the most". The level is named when its own median rose by 5% or more and
 * both years have 20 salaries for it. `levels` carry the name as it reads in
 * a sentence ("staff", "senior"). A move of under 3% is "held near".
 */
export function payHeadline(pay: YearFigure, levels: PaidRow[], years: YearPair, mark: (words: string) => string = (words) => words): string | undefined {
  const change = payChange(pay.now, pay.before);
  if (pay.now === null || change === null) return undefined;
  const amount = mark(dollars(pay.now));
  if (Math.abs(change) < 3) return `Median pay held near ${amount} in ${years.now}`;
  if (change < 0) return `Median pay fell to ${amount} in ${years.now}`;
  const moved = levels
    .filter((level) => level.median !== null && level.before != null && level.count >= ENOUGH && (level.countBefore ?? 0) >= ENOUGH)
    .map((level) => ({ label: level.label, change: payChange(level.median, level.before ?? null) ?? 0 }))
    .sort((a, b) => b.change - a.change);
  const lead = moved[0] && moved[0].change >= 5 && moved[0].change > change ? `, with ${moved[0].label} roles up the most` : ` in ${years.now}`;
  return `Median pay rose to ${amount}${lead}`;
}

/** The quarter chart: "Median pay climbed through the second half of 2026", when each of the last two quarters is above the one before and the fourth is 3% above the second. */
export function climbTitle(quarters: YearFigure[], years: YearPair): string {
  const [, second, third, fourth] = quarters.map((quarter) => quarter.now);
  if (second != null && third != null && fourth != null && third > second && fourth > third && (payChange(fourth, second) ?? 0) >= 3) return `Median pay climbed through the second half of ${years.now}`;
  return quartersTitle(quarters, years);
}

/**
 * Pay by role: "Engineering management, AI and ML, and product pay $200K or
 * more". The mark is the largest multiple of $50K that the top median
 * reaches. Said when one to three roles reach it and others do not.
 */
export function payMarkTitle(rows: PaidRow[], plain: string): string {
  const known = paid(rows).sort((a, b) => b.median - a.median);
  if (known.length < 4) return payExtremesTitle(rows, plain);
  const mark = Math.floor(shownUsd(known[0].median) / 50_000) * 50_000;
  const over = known.filter((row) => shownUsd(row.median) >= mark);
  if (mark <= 0 || over.length > 3 || over.length === known.length) return payExtremesTitle(rows, plain);
  return `${capital(listWords(over.map((row) => inside(row.label))))} ${over.length === 1 ? "pays" : "pay"} ${dollars(mark)} or more`;
}

/**
 * Pay by level: "Staff pay rose 12%, junior and mid-level pay fell". A level
 * is named when both years have 20 salaries for it and its median moved by
 * 3% or more. Labels arrive as they read in a sentence.
 */
export function levelMovesTitle(levels: PaidRow[]): string | undefined {
  const moved = levels
    .filter((level) => level.median !== null && level.before != null && level.count >= ENOUGH && (level.countBefore ?? 0) >= ENOUGH)
    .map((level) => ({ label: level.label, change: payChange(level.median, level.before ?? null) ?? 0 }));
  const up = moved.filter((level) => level.change >= 3).sort((a, b) => b.change - a.change);
  const down = moved.filter((level) => level.change <= -3);
  if (up.length === 0 || down.length === 0) return undefined;
  return `${capital(up[0].label)} pay rose ${Math.round(up[0].change)}%, ${listWords(down.map((level) => level.label))} pay fell`;
}

/** Pay by work mode: "Onsite or hybrid roles pay $25K more than worldwide remote roles". Both need 20 salaries, and the gap must be $5K or more. */
export function scopeGapTitle(onsite: PaidRow | undefined, worldwide: PaidRow | undefined): string | undefined {
  const [a, b] = [onsite && paid([onsite])[0], worldwide && paid([worldwide])[0]];
  if (!a || !b) return undefined;
  const gap = shownUsd(a.median) - shownUsd(b.median);
  if (Math.abs(gap) < 5000) return undefined;
  return gap > 0 ? `Onsite or hybrid roles pay ${dollars(gap)} more than worldwide remote roles` : `Worldwide remote roles pay ${dollars(-gap)} more than onsite or hybrid roles`;
}

/** Pay by technology: "AI Agents, Python and Kubernetes pay the most". Six rows are needed; a tie at the edge of the three shortens the list. */
export function topPaidTitle(rows: PaidRow[], plain: string): string {
  const known = paid(rows).sort((a, b) => b.median - a.median);
  if (known.length < 6) return plain;
  let named = 3;
  while (named > 0 && known[named - 1].median === known[named].median) named--;
  if (named === 0 || known[0].median < known[known.length - 1].median * 1.05) return plain;
  return `${listWords(known.slice(0, named).map((row) => row.label))} ${named === 1 ? "pays" : "pay"} the most`;
}

/** Pay by country: "Roles in the United States pay $51K more than in the United Kingdom", for the two countries with the most salaries. Labels arrive as they read in a sentence. */
export function countryPayTitle(rows: PaidRow[]): string | undefined {
  const [first, second] = paid(rows).sort((a, b) => b.count - a.count);
  if (!first || !second) return undefined;
  const gap = shownUsd(first.median) - shownUsd(second.median);
  if (Math.abs(gap) < 5000) return undefined;
  return `Roles in ${first.label} pay ${dollars(Math.abs(gap))} ${gap > 0 ? "more" : "less"} than in ${second.label}`;
}

/**
 * A monthly share that reached a round mark for the first time: "Roles that
 * show the pay passed 30% in August". The mark is the largest multiple of 10
 * that this year's highest month reaches. Said when no month of last year
 * reached it and three months of this year did.
 */
export function reachedTitle(share: SharedFigure, monthly: YearSeries, subject: string, plain: string): string {
  if (!known(share)) return plain;
  const top = Math.max(0, ...monthly.now.map((value) => value ?? 0));
  const mark = Math.floor(top / 10) * 10;
  const at = (value: number | null) => value !== null && value >= mark;
  if (mark < 10 || monthly.before.some(at) || monthly.now.filter(at).length < 3) return plain;
  return `${subject} passed ${mark}% in ${MONTHS_FULL[monthly.now.findIndex(at)]}`;
}

// ---- Technology, second pass ----

/** The most named technologies when the first three are the same three as last year: "Python, TypeScript and React still lead". */
export function stillLeadTitle(rows: { label: string; now: number | null; before: number | null }[], posts: number, plain: string): string {
  const first = (year: "now" | "before") =>
    rows
      .filter((row) => row[year] !== null)
      .sort((a, b) => (b[year] ?? 0) - (a[year] ?? 0))
      .slice(0, 3)
      .map((row) => row.label);
  const [now, before] = [first("now"), first("before")];
  if (posts >= ENOUGH && now.length === 3 && now.every((name) => before.includes(name))) return `${listWords(now)} still lead`;
  return mostWantedTitle(rows, posts, plain);
}

/** The technologies that moved most: "AI Agents, Evals and PostgreSQL rose the most", "Vue, Go and JavaScript lost the most ground". */
export function movesTitle(moves: { technology: string }[], direction: "rising" | "falling", year: string): string {
  const names = moves.slice(0, 3).map((move) => move.technology);
  if (names.length === 0) return direction === "rising" ? `Rising in ${year}` : `Falling in ${year}`;
  return `${listWords(names)} ${direction === "rising" ? "rose the most" : "lost the most ground"}`;
}

/** The common pairs, when a few technologies make up all of them: "The top 10 pairs are made of just 5 technologies". */
export function pairsTitle(pairs: string[][], plain: string): string {
  const names = new Set(pairs.flat());
  if (pairs.length < 10 || names.size > pairs.length * 0.6) return plain;
  return `The top ${pairs.length} pairs are made of just ${names.size} technologies`;
}

/** The first pair of each funding stage: "React + TypeScript is the top pair at 4 of 6 stages". Said when one pair leads at half the stages or more. */
export function stagePairTitle(tops: string[], plain: string): string {
  if (tops.length < 3) return plain;
  const counts = new Map<string, number>();
  for (const pair of tops) counts.set(pair, (counts.get(pair) ?? 0) + 1);
  const [pair, stages] = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (stages < tops.length / 2) return plain;
  return `${pair} is the top pair at ${stages === tops.length ? `all ${stages}` : `${stages} of ${tops.length}`} stages`;
}

// ---- AI, second pass ----

/**
 * The page headline for AI: "AI tool mentions grew nearly 5×, and 6 in 10
 * roles are tied to AI". A role is tied to AI when it is AI work or its
 * company is an AI company: every role but the ones with no AI at all.
 * Said when the mentions grew by half or more.
 */
export function aiHeadline(tools: SharedFigure, none: SharedFigure, mark: (words: string) => string = (words) => words): string | undefined {
  if (!known(tools) || !known(none) || tools.before <= 0) return undefined;
  const ratio = tools.now / tools.before;
  if (ratio < 1.5) return undefined;
  return `AI tool mentions grew ${mark(timesWords(ratio))}, and ${mark(inTen(100 - none.now))} roles are tied to AI`;
}

/** A share in the two halves of this year: "AI tool mentions rose from 9% to 16% within 2026". `of` is the smaller whole of the two halves. */
export function withinYearTitle(first: number | null, second: number | null, of: number, subject: string, year: string, plain: string): string {
  if (first === null || second === null || of < ENOUGH) return plain;
  const [a, b] = [Math.round(first), Math.round(second)];
  if (Math.abs(second - first) < 2 || a === b) return plain;
  return `${subject} ${b > a ? "rose" : "fell"} from ${a}% to ${b}% within ${year}`;
}

/** Roles that are not AI work, at an AI company: "4 in 10 roles are non-AI work at an AI company". Said from a quarter of all roles. */
export function aiCompanyTitle(product: SharedFigure, plain: string): string {
  if (product.now === null || product.of.now < ENOUGH || product.now < 25) return plain;
  return `${capital(inTen(product.now))} roles are non-AI work at an AI company`;
}

/** The two kinds of AI work: "Applied AI roles grew while core ML roles stayed flat". A move of under one point is flat. */
export function kindsTitle(applied: SharedFigure, core: SharedFigure, plain: string): string {
  if (!known(applied) || !known(core)) return plain;
  const [a, c] = [applied.now - applied.before, core.now - core.before];
  if (a >= 1 && Math.abs(c) < 1) return "Applied AI roles grew while core ML roles stayed flat";
  if (a >= 1 && c <= -1) return "Applied AI roles grew while core ML roles shrank";
  if (a >= 1 && c >= 1) return "Applied AI and core ML roles both grew";
  return shareMoveTitle(applied, "Applied AI roles", plain);
}

/** One kind of role with its pay and its share of remote roles. The label reads as the subject of a sentence. */
export interface KindProfile {
  label: string;
  median: number | null;
  salaries: number;
  remote: number | null;
  roles: number;
}

/** Pay and remote work by kind of role: "Core ML roles pay the most and are the least open to remote work". Three kinds with 20 salaries are needed, and the top two medians must differ as printed. */
export function aiProfileTitle(rows: KindProfile[], plain: string): string {
  const byPay = rows.filter((row): row is KindProfile & { median: number } => row.median !== null && row.salaries >= ENOUGH).sort((a, b) => b.median - a.median);
  const byRemote = rows.filter((row): row is KindProfile & { remote: number } => row.remote !== null && row.roles >= ENOUGH).sort((a, b) => a.remote - b.remote);
  if (byPay.length < 3 || byRemote.length < 3 || shownUsd(byPay[0].median) === shownUsd(byPay[1].median)) return plain;
  const [top, least] = [byPay[0], byRemote[0]];
  return top.label === least.label ? `${top.label} pay the most and are the least open to remote work` : `${top.label} pay the most, ${inside(least.label)} are the least open to remote work`;
}

/** The AI building block named most: "AI Agents: named in 12% of job posts, up from 6%". Said from 5% of job posts: under that, the first of the list is no finding. */
export function blockTitle(rows: { label: string; now: number | null; before: number | null }[], posts: number, plain: string): string {
  const [first] = rows;
  if (!first || first.now === null || first.now < 5 || posts < ENOUGH) return plain;
  const [now, before] = [Math.round(first.now), first.before === null ? null : Math.round(first.before)];
  if (before === null || now === before) return `${first.label}: named in ${now}% of job posts`;
  return `${first.label}: named in ${now}% of job posts, ${now > before ? "up" : "down"} from ${before}%`;
}

/** The stack of applied AI roles beside the stack of roles with no AI: "Applied AI roles name the same stack as other roles, plus AI Agents". Five names each; three or more must be shared. */
export function sameStackTitle(applied: string[], other: string[], plain: string): string {
  const shared = applied.filter((name) => other.includes(name));
  const extra = applied.filter((name) => !other.includes(name));
  if (applied.length < 5 || other.length < 5 || shared.length < 3 || extra.length === 0) return plain;
  return `Applied AI roles name the same stack as other roles, plus ${listWords(extra)}`;
}

// ---- The Levels page, second pass ----

/**
 * The headline of the Levels page: "Half of 2026 roles name no level, and
 * {57%} of the rest ask for a senior". `none` is the share of all roles that
 * name no level; `senior` is a share of the roles that do name one, which is
 * why the sentence says "of the rest". Undefined (the page keeps its plain
 * headline) with too few roles on either side, and where nearly every role
 * names a level (engineering managers: 1% name none), because "no level" is
 * then no finding.
 */
export function levelsHeadline(none: SharedFigure, senior: SharedFigure, year: string, mark: (text: string) => string = (text) => text): string | undefined {
  if (none.now === null || senior.now === null || none.of.now < ENOUGH || senior.of.now < ENOUGH || none.now < 20) return undefined;
  return `${capital(fractionWords(none.now / 100))} of ${year} roles name no level, and ${mark(`${Math.round(senior.now)}%`)} of the rest ask for a senior`;
}

/** The funded stages up to the first large round. Bootstrapped is not one of them: it is no round at all. */
const EARLY_STAGES = ["pre_seed", "seed", "series_a"];

/**
 * The stage card: "Over half of the posts that name a stage are pre-seed to
 * Series A". The rows are shares of the job posts that name a stage, and
 * `stated` is how many posts those are. Under half, the stage named most
 * takes the title; with too few posts the card keeps its plain title.
 */
export function stageTitle(rows: { key: string; label: string; now: number | null }[], stated: number): string | undefined {
  if (stated < ENOUGH) return undefined;
  const early = rows.filter((row) => EARLY_STAGES.includes(row.key)).reduce((sum, row) => sum + (row.now ?? 0), 0);
  if (early > 50) return "Over half of the posts that name a stage are pre-seed to Series A";
  const [top] = [...rows].sort((a, b) => (b.now ?? 0) - (a.now ?? 0));
  return top && top.now ? `${top.label} is the stage job posts name most` : undefined;
}

/**
 * The industry card: "AI and ML, fintech, and developer tools post a third of
 * the jobs". The rows are shares of all job posts, the largest first, and the
 * title adds up the first three. Undefined with under three rows, with "Other"
 * among them, or with too few posts.
 */
export function topThreeTitle(rows: { label: string; now: number | null }[], posts: number): string | undefined {
  const top = rows.slice(0, 3);
  if (posts < ENOUGH || top.length < 3 || top.some((row) => row.now === null || row.label === "Other")) return undefined;
  const sum = top.reduce((total, row) => total + (row.now ?? 0), 0);
  return `${listWords(top.map((row, position) => (position === 0 ? row.label : inside(row.label))))} post ${fractionWords(sum / 100)} of the jobs`;
}
