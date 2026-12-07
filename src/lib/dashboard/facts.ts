/**
 * The "Fun facts" page: facts that fit no other page. The words in the posts,
 * the top of the pay ranges, the years of experience asked for, the length of
 * a post, and how a post asks you to apply.
 *
 * Each function takes the rows of one saved file for this year and for last
 * year, and gives back what its card draws, with the title of the card as a
 * finding. Nothing here reads a file and no number is typed in: the rows are
 * passed in, so a test can hand over a few rows of its own.
 *
 * Three rules that keep an odd fact honest:
 *   - a share is compared with a share (this year has fewer posts so far);
 *   - a word needs 20 job posts in one of the two years to be ranked;
 *   - under 20 of anything, a title makes no claim and stays plain.
 */
import type { Cell } from "../metrics/metric";
import { changePercent, pointsBetween, type YearFigure, type YearPair } from "./figures";

type Row = Record<string, Cell>;
const num = (cell: Cell | undefined): number => (typeof cell === "number" ? cell : 0);
const text = (cell: Cell | undefined): string => (typeof cell === "string" ? cell : "");
const percent = (part: number, whole: number): number | null => (whole > 0 ? (100 * part) / whole : null);

/** Under this many (job posts, roles) a share or a change is noise. */
const ENOUGH = 20;

/** One number for each of the two years. */
export interface Counts {
  now: number;
  before: number;
}

/** A share in each of the two years, in percent, with the counts behind it. */
export interface Shared extends YearFigure {
  /** The change in percentage points, between the two shares as they are printed. */
  points: number | null;
  /** How many: the job posts that contain the word, the roles in the band. */
  count: Counts;
  /** What the share is taken of. */
  of: Counts;
}

function shared(count: Counts, of: Counts): Shared {
  const figure = { now: percent(count.now, of.now), before: percent(count.before, of.before) };
  return { ...figure, points: pointsBetween(figure.now, figure.before), count, of };
}

const solid = (figure: Shared): figure is Shared & { now: number; before: number } => figure.now !== null && figure.before !== null && Math.min(figure.of.now, figure.of.before) >= ENOUGH;

// ---- The words in the posts ----

export interface WordShare extends Shared {
  word: string;
}

/** Every word of the saved list with its share of job posts in the two years. */
export function wordShares(now: Row[], before: Row[]): WordShare[] {
  const earlier = new Map(before.map((row) => [text(row.word), row]));
  return now.map((row) => {
    const old = earlier.get(text(row.word));
    return { word: text(row.word), ...shared({ now: num(row.job_posts), before: num(old?.job_posts) }, { now: num(row.of_job_posts), before: num(old?.of_job_posts) }) };
  });
}

/**
 * The words whose share of job posts moved most, in percentage points: the
 * same rule as for technologies (years.ts). A word in fewer than 20 job posts
 * in both years is left out: from 2 posts to 6 it has "tripled" and means nothing.
 */
export function wordMoves(words: WordShare[], count = 8): { rising: WordShare[]; falling: WordShare[] } {
  const moves = words
    .filter((word) => solid(word) && Math.max(word.count.now, word.count.before) >= ENOUGH)
    // Ranked by the change as printed; two changes that print the same are ordered by the exact change.
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (b.now ?? 0) - (b.before ?? 0) - ((a.now ?? 0) - (a.before ?? 0)));
  return { rising: moves.filter((word) => (word.points ?? 0) > 0).slice(0, count), falling: moves.filter((word) => (word.points ?? 0) < 0).slice(-count).reverse() };
}

/** A word must have been in this many job posts last year for "in none this year" to be worth a sentence. */
const A_FEW = 5;

/** The words that were in a few job posts last year and are in none this year. Most posts last year first. */
export function goneWords(words: WordShare[]): WordShare[] {
  return words.filter((word) => word.count.now === 0 && word.count.before >= A_FEW && word.of.now >= ENOUGH).sort((a, b) => b.count.before - a.count.before);
}

/** The title of a word card: the word that moved most. “agentic” gained the most ground in 2026. */
export function wordTitle(moves: WordShare[], direction: "rising" | "falling", year: string): string {
  if (moves.length === 0) return direction === "rising" ? `Words that gained ground in ${year}` : `Words that lost ground in ${year}`;
  return `“${moves[0].word}” ${direction === "rising" ? "gained" : "lost"} the most ground in ${year}`;
}

/** The headline of the page, from the word that gained most: “agentic” is in {9.4%} of 2026 job posts, up from 3.9%. */
export function factsHeadline(rising: WordShare[], years: YearPair, mark: (words: string) => string = (words) => words): string {
  const top = rising[0];
  if (!top || top.now === null || top.before === null) return `Odd facts from the job posts of ${years.now}`;
  return `“${top.word}” is in ${mark(`${top.now.toFixed(1)}%`)} of ${years.now} job posts, up from ${top.before.toFixed(1)}%`;
}

// ---- The top of the pay ranges ----

/** Where each band starts, in US dollars a year. The last one has no upper end. */
export const PAY_BANDS = [0, 100_000, 150_000, 200_000, 250_000, 300_000];

const thousands = (usd: number) => `$${Math.round(usd / 1000)}K`;

/** "Under $100K", "$100K to $149K", "$300K or more". */
export function bandLabel(from: number): string {
  const position = PAY_BANDS.indexOf(from);
  if (position === 0) return `Under ${thousands(PAY_BANDS[1])}`;
  if (position === PAY_BANDS.length - 1) return `${thousands(from)} or more`;
  return `${thousands(from)} to ${thousands(PAY_BANDS[position + 1] - 1000)}`;
}

export interface PayTops {
  bands: (Shared & { from: number; label: string })[];
  /** The last band: the roles whose highest figure is $300K or more. */
  top: Shared & { from: number; label: string };
  /** The roles with a pay figure in dollars, each counted once. */
  of: Counts;
  /** The highest figure of each year; null when no role names one. */
  highest: YearFigure;
}

/** The roles of each band as shares of the roles that name a pay figure. A band with no row has no roles. */
export function payTops(now: Row[], before: Row[]): PayTops {
  const roles = (rows: Row[], from: number) => num(rows.find((row) => row.from_usd === from)?.roles);
  const sum = (rows: Row[]) => rows.reduce((all, row) => all + num(row.roles), 0);
  const highest = (rows: Row[]) => (rows.length > 0 ? Math.max(...rows.map((row) => num(row.highest_usd))) : null);
  const of = { now: sum(now), before: sum(before) };
  const bands = PAY_BANDS.map((from) => ({ from, label: bandLabel(from), ...shared({ now: roles(now, from), before: roles(before, from) }, of) }));
  return { bands, top: bands[bands.length - 1], of, highest: { now: highest(now), before: highest(before) } };
}

/**
 * "9.7% of roles with a pay figure reach $300K, up from 7.3%". The card prints
 * the same share large under its title, so the title keeps the decimal: "10%"
 * above "9.7%" would read as two different numbers. A move of under one point
 * is "about the same as in 2025".
 */
export function payTopTitle(top: Shared & { from: number }, years: YearPair): string {
  if (!solid(top)) return "The top of the pay ranges";
  const against = top.points === null || Math.abs(top.points) < 1 ? `about the same as in ${years.before}` : `${top.points > 0 ? "up" : "down"} from ${top.before.toFixed(1)}%`;
  return `${top.now.toFixed(1)}% of roles with a pay figure reach ${thousands(top.from)}, ${against}`;
}

// ---- The years of experience asked for ----

/** The groups of the card: each is the years it holds. A year almost no post asks for (9) sits with its neighbour. */
const YEAR_GROUPS: { years: number[]; label: string }[] = [
  { years: [0, 1], label: "1 year or less" },
  { years: [2], label: "2 years" },
  { years: [3], label: "3 years" },
  { years: [4], label: "4 years" },
  { years: [5], label: "5 years" },
  { years: [6], label: "6 years" },
  { years: [7], label: "7 years" },
  { years: [8, 9], label: "8 or 9 years" },
  { years: [10], label: "10 years or more" },
];

export interface YearsAsked {
  groups: (Shared & { label: string; years: number[] })[];
  /** The roles that name a number of years, as a share of all roles. */
  naming: Shared;
}

/** The roles of each group as shares of the roles that name a number. The row with no `years` is the roles that name none. */
export function yearsAsked(now: Row[], before: Row[]): YearsAsked {
  const named = (rows: Row[]) => rows.filter((row) => typeof row.years === "number");
  const sum = (rows: Row[]) => rows.reduce((all, row) => all + num(row.roles), 0);
  const inGroup = (rows: Row[], years: number[]) => sum(named(rows).filter((row) => years.includes(num(row.years))));
  const naming = { now: sum(named(now)), before: sum(named(before)) };
  return {
    groups: YEAR_GROUPS.map((group) => ({ ...group, ...shared({ now: inGroup(now, group.years), before: inGroup(before, group.years) }, naming) })),
    naming: shared(naming, { now: sum(now), before: sum(before) }),
  };
}

/** "5 years is the number asked for most", when one single number leads. */
export function yearsTitle(asked: YearsAsked): string {
  const plain = "Years of experience asked for";
  if (asked.naming.count.now < ENOUGH) return plain;
  const top = [...asked.groups].sort((a, b) => b.count.now - a.count.now)[0];
  return top && top.years.length === 1 ? `${top.label} is the number asked for most` : plain;
}

// ---- The length of a post ----

export interface PostLength {
  /** The median number of words of a post that states the pay of a role, and of one that states none. */
  withPay: YearFigure;
  without: YearFigure;
  posts: { withPay: Counts; without: Counts };
  /** The shortest and the longest job post of this year, in words. */
  shortest: number | null;
  longest: number | null;
}

export function postLength(now: Row[], before: Row[]): PostLength {
  const pick = (rows: Row[], pay: boolean) => rows.find((row) => row.shows_pay === pay);
  const median = (rows: Row[], pay: boolean) => (pick(rows, pay) ? num(pick(rows, pay)?.median_words) : null);
  const posts = (pay: boolean) => ({ now: num(pick(now, pay)?.job_posts), before: num(pick(before, pay)?.job_posts) });
  return {
    withPay: { now: median(now, true), before: median(before, true) },
    without: { now: median(now, false), before: median(before, false) },
    posts: { withPay: posts(true), without: posts(false) },
    shortest: now.length > 0 ? Math.min(...now.map((row) => num(row.shortest_words))) : null,
    longest: now.length > 0 ? Math.max(...now.map((row) => num(row.longest_words))) : null,
  };
}

/** "A post that shows the pay is 20% longer". Under 3% either way the two are "about as long". */
export function lengthTitle(length: PostLength): string {
  const plain = "The length of a job post";
  const [pay, none] = [length.withPay.now, length.without.now];
  if (pay === null || none === null || Math.min(length.posts.withPay.now, length.posts.without.now) < ENOUGH) return plain;
  const change = changePercent(pay, none);
  if (change === null) return plain;
  if (Math.abs(change) < 3) return "A post that shows the pay is about as long as one that does not";
  return `A post that shows the pay is ${Math.round(Math.abs(change))}% ${change > 0 ? "longer" : "shorter"}`;
}

// ---- How to apply ----

/** The ways to apply a post can give, in the order of the card, as the model names them. */
export const APPLY_WAYS: { key: string; label: string }[] = [
  { key: "application_link", label: "A link only" },
  { key: "direct_email", label: "An email address only" },
  { key: "both", label: "A link and an email address" },
  { key: "not_stated", label: "Neither" },
];

export interface ApplyWays {
  ways: (Shared & { key: string; label: string })[];
  /** The job posts that give an email address, alone or beside a link. */
  email: Shared;
}

export function applyWays(now: Row[], before: Row[]): ApplyWays {
  const posts = (rows: Row[], way: string) => num(rows.find((row) => row.contact_type === way)?.job_posts);
  const sum = (rows: Row[]) => rows.reduce((all, row) => all + num(row.job_posts), 0);
  const of = { now: sum(now), before: sum(before) };
  const count = (way: string) => ({ now: posts(now, way), before: posts(before, way) });
  const [alone, both] = [count("direct_email"), count("both")];
  return {
    ways: APPLY_WAYS.map((way) => ({ ...way, ...shared(count(way.key), of) })),
    email: shared({ now: alone.now + both.now, before: alone.before + both.before }, of),
  };
}

/** "36% of job posts give an email address, down from 42%". A move of under one point is "about the same as in 2025". */
export function applyTitle(email: Shared, years: YearPair): string {
  if (!solid(email)) return "How a job post asks you to apply";
  const [now, before] = [Math.round(email.now), Math.round(email.before)];
  const against = Math.abs(email.now - email.before) < 1 || now === before ? `about the same as in ${years.before}` : `${now > before ? "up" : "down"} from ${before}%`;
  return `${now}% of job posts give an email address, ${against}`;
}
