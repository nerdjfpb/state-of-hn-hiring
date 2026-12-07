import assert from "node:assert/strict";
import { test } from "node:test";
import { applyTitle, applyWays, bandLabel, factsHeadline, goneWords, lengthTitle, PAY_BANDS, payTops, payTopTitle, postLength, wordMoves, wordShares, wordTitle, yearsAsked, yearsTitle } from "./facts";

const YEARS = { now: "2026", before: "2025" };
/** One row of post-words: a word in so many of a year's job posts. */
const word = (name: string, posts: number, of = 1000) => ({ word: name, job_posts: posts, of_job_posts: of });

test("a word is ranked by the change of its share, not of its count", () => {
  // This year has half the job posts. "frontend" is in fewer posts and in a larger share of them.
  const words = wordShares([word("frontend", 100, 500), word("agentic", 50, 500)], [word("frontend", 150), word("agentic", 20)]);
  const frontend = words.find((entry) => entry.word === "frontend");
  assert.equal(frontend?.now, 20);
  assert.equal(frontend?.before, 15);
  assert.equal(frontend?.points, 5);
  assert.deepEqual(wordMoves(words).rising.map((entry) => entry.word), ["agentic", "frontend"]);
  assert.deepEqual(wordMoves(words).falling, []);
});

test("the words that lost most come first in the falling list, and a list keeps its length", () => {
  const now = [word("a", 300), word("b", 100), word("c", 150), word("d", 90), word("e", 200)];
  const before = [word("a", 100), word("b", 200), word("c", 300), word("d", 100), word("e", 200)];
  const moves = wordMoves(wordShares(now, before), 2);
  assert.deepEqual(moves.rising.map((entry) => entry.word), ["a"]);
  // c lost 15 points, b lost 10, d lost 1: the two largest falls, the largest first. e did not move and is in neither list.
  assert.deepEqual(moves.falling.map((entry) => entry.word), ["c", "b"]);
});

test("a word in fewer than 20 job posts in both years is not ranked", () => {
  // From 2 posts to 15: over seven times as many, and still too few to say anything.
  const words = wordShares([word("vibe coding", 15), word("agentic", 90)], [word("vibe coding", 2), word("agentic", 40)]);
  assert.deepEqual(wordMoves(words).rising.map((entry) => entry.word), ["agentic"]);
  // 19 last year and 20 this year is enough: one of the two years reaches 20.
  assert.equal(wordMoves(wordShares([word("evals", 20, 100)], [word("evals", 19, 1000)])).rising.length, 1);
});

test("a word that is gone was in a few posts last year and is in none this year", () => {
  const words = wordShares([word("rockstar", 0), word("ninja", 0), word("mission", 300)], [word("rockstar", 10), word("ninja", 1), word("mission", 400)]);
  // One post last year is not worth a sentence.
  assert.deepEqual(goneWords(words).map((entry) => entry.word), ["rockstar"]);
  // With no job posts this year at all, nothing is "gone".
  assert.deepEqual(goneWords(wordShares([word("rockstar", 0, 0)], [word("rockstar", 10)])), []);
});

test("the word cards and the page are titled by the word that moved most", () => {
  const moves = wordMoves(wordShares([word("agentic", 94), word("frontend", 118)], [word("agentic", 39), word("frontend", 185)]));
  assert.equal(wordTitle(moves.rising, "rising", "2026"), "“agentic” gained the most ground in 2026");
  assert.equal(wordTitle(moves.falling, "falling", "2026"), "“frontend” lost the most ground in 2026");
  assert.equal(wordTitle([], "falling", "2026"), "Words that lost ground in 2026");
  assert.equal(factsHeadline(moves.rising, YEARS, (words) => `{${words}}`), "“agentic” is in {9.4%} of 2026 job posts, up from 3.9%");
  assert.equal(factsHeadline([], YEARS), "Odd facts from the job posts of 2026");
});

test("the pay bands are named by their ends", () => {
  assert.deepEqual(PAY_BANDS.map(bandLabel), ["Under $100K", "$100K to $149K", "$150K to $199K", "$200K to $249K", "$250K to $299K", "$300K or more"]);
});

test("the top of the pay ranges is a share of the roles that name a figure", () => {
  const band = (from: number, roles: number, highest: number) => ({ from_usd: from, roles, highest_usd: highest });
  const tops = payTops([band(0, 50, 90_000), band(200_000, 130, 240_000), band(300_000, 20, 750_000)], [band(0, 60, 95_000), band(200_000, 130, 249_000), band(300_000, 10, 600_000)]);
  assert.deepEqual(tops.of, { now: 200, before: 200 });
  assert.equal(tops.top.now, 10);
  assert.equal(tops.top.before, 5);
  assert.equal(tops.top.points, 5);
  // A band with no row has no roles: it is drawn as 0%, not left out.
  assert.equal(tops.bands.find((entry) => entry.from === 150_000)?.now, 0);
  assert.deepEqual(tops.highest, { now: 750_000, before: 600_000 });
  assert.equal(payTopTitle(tops.top, YEARS), "10.0% of roles with a pay figure reach $300K, up from 5.0%");
});

test("the title of the pay card makes no claim from a few roles or a small move", () => {
  const band = (roles: number) => [{ from_usd: 300_000, roles, highest_usd: 400_000 }, { from_usd: 0, roles: 100 - roles, highest_usd: 90_000 }];
  assert.equal(payTopTitle(payTops(band(10), band(10)).top, YEARS), "10.0% of roles with a pay figure reach $300K, about the same as in 2025");
  // Nineteen roles with a figure this year.
  assert.equal(payTopTitle(payTops([{ from_usd: 300_000, roles: 19, highest_usd: 400_000 }], band(10)).top, YEARS), "The top of the pay ranges");
  assert.equal(payTopTitle(payTops([], []).top, YEARS), "The top of the pay ranges");
});

test("the years asked for are shares of the roles that name a number", () => {
  const year = (years: number | null, roles: number) => ({ years, roles });
  const asked = yearsAsked([year(0, 5), year(1, 5), year(3, 20), year(5, 50), year(8, 9), year(9, 1), year(10, 10), year(null, 900)], [year(3, 30), year(5, 30), year(null, 940)]);
  // 100 of the 1,000 roles name a number.
  assert.equal(asked.naming.now, 10);
  assert.deepEqual(asked.naming.count, { now: 100, before: 60 });
  const share = (label: string) => asked.groups.find((group) => group.label === label)?.now;
  // "No experience" and one year are one group, and so are eight and nine years.
  assert.equal(share("1 year or less"), 10);
  assert.equal(share("8 or 9 years"), 10);
  assert.equal(share("5 years"), 50);
  // The roles that name no number are in no group.
  assert.equal(asked.groups.reduce((sum, group) => sum + group.count.now, 0), 100);
  assert.equal(yearsTitle(asked), "5 years is the number asked for most");
});

test("the title of the years card stays plain when a joined group leads or too few roles name a number", () => {
  const year = (years: number | null, roles: number) => ({ years, roles });
  assert.equal(yearsTitle(yearsAsked([year(8, 30), year(9, 30), year(5, 40), year(null, 100)], [])), "Years of experience asked for");
  assert.equal(yearsTitle(yearsAsked([year(5, 19), year(null, 100)], [])), "Years of experience asked for");
});

test("the length card compares a post that shows the pay with one that does not", () => {
  const group = (pay: boolean, posts: number, median: number, shortest: number, longest: number) => ({ shows_pay: pay, job_posts: posts, median_words: median, shortest_words: shortest, longest_words: longest });
  const length = postLength([group(true, 1000, 170, 13, 613), group(false, 2000, 142, 7, 759)], [group(true, 900, 152, 15, 432), group(false, 3000, 137, 7, 718)]);
  assert.deepEqual(length.withPay, { now: 170, before: 152 });
  assert.deepEqual(length.without, { now: 142, before: 137 });
  // The shortest and longest post of this year, whichever group it is in.
  assert.equal(length.shortest, 7);
  assert.equal(length.longest, 759);
  assert.equal(lengthTitle(length), "A post that shows the pay is 20% longer");
  assert.equal(lengthTitle(postLength([group(true, 1000, 120, 10, 500), group(false, 2000, 150, 7, 700)], [])), "A post that shows the pay is 20% shorter");
  assert.equal(lengthTitle(postLength([group(true, 1000, 150, 10, 500), group(false, 2000, 148, 7, 700)], [])), "A post that shows the pay is about as long as one that does not");
  // Nineteen posts with the pay are too few for a median to mean much.
  assert.equal(lengthTitle(postLength([group(true, 19, 170, 10, 500), group(false, 2000, 142, 7, 700)], [])), "The length of a job post");
  assert.equal(lengthTitle(postLength([], [])), "The length of a job post");
});

test("an email address counts whether it stands alone or beside a link", () => {
  const way = (name: string, posts: number) => ({ contact_type: name, job_posts: posts });
  const apply = applyWays([way("application_link", 600), way("direct_email", 200), way("both", 160), way("not_stated", 40)], [way("application_link", 560), way("direct_email", 220), way("both", 200), way("not_stated", 20)]);
  assert.deepEqual(apply.ways.map((entry) => entry.now), [60, 20, 16, 4]);
  assert.equal(apply.email.now, 36);
  assert.equal(apply.email.before, 42);
  assert.equal(applyTitle(apply.email, YEARS), "36% of job posts give an email address, down from 42%");
  assert.equal(applyTitle(applyWays([way("direct_email", 5)], [way("direct_email", 500)]).email, YEARS), "How a job post asks you to apply");
});
