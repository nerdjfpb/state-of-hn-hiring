import assert from "node:assert/strict";
import { test } from "node:test";
import { ROLE_FAMILIES } from "../extraction/schema";
import { metricIndex, metrics } from "../metrics/files";
import { metricRows } from "../metrics/metric";
import { key, parts, plain } from "./emphasis";
import { DEFAULT_FILTERS, OVERVIEW, parseFilterSegments, SCOPES, type Filters } from "./filters";
import { pointsBetween } from "./figures";
import { changeHeadline, changePercent, filterWords, hiringHeadline, hiringSubject, medianPay, monthlyAverage, openMonth, shareHeadline, soFar, stackMoves, stackSeries, total, yearPair, yearRanking, yearRows, yearSeries, yearShare, yearsLine } from "./years";

/** The words of a sentence that are marked as its key figures. */
const keys = (sentence: string) => parts(sentence).filter((part) => part.key).map((part) => part.text);

test("the two years are the year of the newest month and the one before", () => {
  const years = yearPair();
  const newest = metricIndex.months[metricIndex.months.length - 1].month;
  assert.equal(years.now, newest.slice(0, 4));
  assert.equal(Number(years.before), Number(years.now) - 1);
});

test("a year's job posts are the sum of its months, counted a second way", () => {
  const years = yearPair();
  const posts = yearSeries("monthly-volume", DEFAULT_FILTERS, "job_posts");
  assert.equal(posts.now.length, 12);
  assert.equal(posts.before.length, 12);
  // Worked out again here straight from the file, without the helper.
  const rows = metricRows(metrics["monthly-volume"]).filter((row) => row.role_family === "all" && row.scope === "all");
  const sum = (year: string) => rows.filter((row) => String(row.month).startsWith(year)).reduce((count, row) => count + Number(row.job_posts), 0);
  assert.equal(total(posts.now), sum(years.now));
  assert.equal(total(posts.before), sum(years.before));
});

test("every month in the data counts as it stands, and a month not in the data is empty, not zero", () => {
  const posts = yearSeries("monthly-volume", DEFAULT_FILTERS, "job_posts");
  const known = new Set(metricIndex.months.map((entry) => entry.month));
  const years = yearPair();
  posts.now.forEach((value, position) => assert.equal(value === null, !known.has(`${years.now}-${String(position + 1).padStart(2, "0")}`)));
  // A cut-down index with one month: the other eleven are null.
  const january = { ...metricIndex, months: metricIndex.months.filter((entry) => entry.month === `${years.now}-01`) };
  const short = yearSeries("monthly-volume", DEFAULT_FILTERS, "job_posts", january);
  assert.equal(short.now.filter((value) => value !== null).length, 1);
  assert.equal(short.before.filter((value) => value !== null).length, 0);
});

test("the headline states the change in job posts between the two years", () => {
  const years = yearPair();
  const posts = yearSeries("monthly-volume", DEFAULT_FILTERS, "job_posts");
  const change = changePercent(total(posts.now), total(posts.before));
  assert.ok(change !== null);
  const headline = hiringHeadline(DEFAULT_FILTERS);
  if (Math.abs(change) < 3) assert.equal(plain(headline), `Hiring on Hacker News held steady in ${years.now}`);
  else assert.equal(plain(headline), `Hiring on Hacker News ${change < 0 ? "fell" : "rose"} ${Math.round(Math.abs(change))}% in ${years.now}`);
  // The one thing marked for the eye is the figure itself.
  assert.deepEqual(keys(headline), [Math.abs(change) < 3 ? "held steady" : `${Math.round(Math.abs(change))}%`]);
  assert.match(hiringHeadline({ ...DEFAULT_FILTERS, role_family: "backend" }), /^Backend hiring/);
});

test("a share is part of whole for the year, and its change is in points", () => {
  const pay = yearShare("salary-transparency", DEFAULT_FILTERS, "with_pay", "roles");
  const rows = metricRows(metrics["salary-transparency"]).filter((row) => row.role_family === "all" && row.scope === "all" && String(row.month).startsWith(yearPair().now));
  const share = (100 * rows.reduce((count, row) => count + Number(row.with_pay), 0)) / rows.reduce((count, row) => count + Number(row.roles), 0);
  assert.ok(pay.now !== null && pay.before !== null && pay.points !== null);
  assert.ok(Math.abs(pay.now - share) < 1e-9);
  // The change is between the two shares as they are printed, so a chip never disagrees with the numbers beside it.
  assert.equal(pay.points, Number((Number(pay.now.toFixed(1)) - Number(pay.before.toFixed(1))).toFixed(1)));
});

test("every role and work mode gives a page with sane numbers", () => {
  for (const role_family of ["all", ...ROLE_FAMILIES]) {
    for (const scope of ["all", ...SCOPES]) {
      const filters: Filters = { role_family, scope, period: "all" };
      const where = `${role_family}/${scope}`;
      const headline = hiringHeadline(filters);
      assert.ok(headline.length > 10 && !/NaN|Infinity|undefined|null/.test(headline), `${where}: ${headline}`);
      for (const share of [yearShare("salary-transparency", filters, "with_pay", "roles"), yearShare("remote-scope", filters, "worldwide", "remote_roles")]) {
        for (const value of [share.now, share.before]) assert.ok(value === null || (value >= 0 && value <= 100), `${where}: share ${value}`);
      }
      const { rising, falling } = stackMoves(filters);
      assert.ok(rising.length <= 5 && falling.length <= 5, where);
      assert.ok(rising.every((move) => move.points > 0 && Number.isFinite(move.now)), where);
      assert.ok(falling.every((move) => move.points < 0 && Number.isFinite(move.before)), where);
      const pay = medianPay(filters, yearPair().now);
      assert.ok(pay.median === null || pay.median > 0, where);
    }
  }
});

test("the technologies that moved are ranked by the size of the move", () => {
  const { rising, falling } = stackMoves(DEFAULT_FILTERS);
  assert.ok(rising.length > 0 && falling.length > 0);
  for (let position = 1; position < rising.length; position++) assert.ok(rising[position - 1].points >= rising[position].points);
  for (let position = 1; position < falling.length; position++) assert.ok(falling[position - 1].points <= falling[position].points);
});

test("the overview compares whole years, so it takes no time range", () => {
  assert.equal(OVERVIEW.usesPeriod, false);
  assert.ok(parseFilterSegments(["backend"], metricIndex));
  assert.equal(filterWords(DEFAULT_FILTERS), "");
  assert.equal(filterWords({ role_family: "backend", scope: "remote_worldwide", period: "all" }), "Backend roles, remote, worldwide");
});

test("a headline states a change or a share, marks its key figure, and makes no claim without the numbers", () => {
  const years = yearPair();
  const rose = changeHeadline("Median stated pay", { now: 110, before: 100 }, "fallback");
  assert.equal(plain(rose), `Median stated pay rose 10% in ${years.now}`);
  assert.deepEqual(keys(rose), ["10%"]);
  assert.equal(plain(changeHeadline("Median stated pay", { now: 80, before: 100 }, "fallback")), `Median stated pay fell 20% in ${years.now}`);
  const steady = changeHeadline("Median stated pay", { now: 101, before: 100 }, "fallback");
  assert.equal(plain(steady), `Median stated pay held steady in ${years.now}`);
  assert.deepEqual(keys(steady), ["held steady"]);
  assert.equal(changeHeadline("Median stated pay", { now: 101, before: null }, "fallback"), "fallback");

  const remote = shareHeadline({ now: 38.6, before: 44.2 }, "roles were open to remote work", "fallback");
  assert.equal(plain(remote), `39% of roles were open to remote work in ${years.now}, down from 44%`);
  assert.deepEqual(keys(remote), ["39%"], "this year's share is the key figure, not last year's");
  assert.equal(plain(shareHeadline({ now: 12.2, before: 11.9 }, "roles", "fallback")), `12% of roles in ${years.now}, about the same as in ${years.before}`);
  assert.equal(plain(shareHeadline({ now: 51.3, before: 52.0 }, "roles", "fallback")), `51% of roles in ${years.now}, about the same as in ${years.before}`, "under one point is not a fall");
  assert.equal(shareHeadline({ now: 50, before: 10, of: { now: 4, before: 200 } }, "roles", "fallback"), "fallback", "four roles are too few for a claim");
  assert.equal(shareHeadline({ now: null, before: 10 }, "roles", "fallback"), "fallback");
});

test("a sentence keeps its words when its marks are taken away, and one with no marks is a single plain piece", () => {
  assert.equal(key("20%"), "{20%}");
  assert.equal(plain("Hiring fell {20%} in 2026"), "Hiring fell 20% in 2026");
  assert.deepEqual(parts("Hiring fell {20%} in 2026"), [
    { text: "Hiring fell ", key: false },
    { text: "20%", key: true },
    { text: " in 2026", key: false },
  ]);
  assert.deepEqual(keys("{3,185} job posts, down from {3,957}"), ["3,185", "3,957"]);
  assert.deepEqual(parts("No figure here"), [{ text: "No figure here", key: false }]);
});

test("the average month leaves out the months that are not in the data", () => {
  assert.equal(monthlyAverage([10, 20, null]), 15);
  assert.equal(monthlyAverage([null, null]), null);
});

test("a ranking of this year has last year's figure beside it, or null when last year's list does not hold it", () => {
  const years = yearPair();
  const rows = yearRows("top-countries", DEFAULT_FILTERS);
  assert.ok(rows.now.length > 0 && rows.before.length > 0);
  assert.ok(rows.now.every((row) => row.period === years.now) && rows.before.every((row) => row.period === years.before));
  const ranked = yearRanking("top-countries", DEFAULT_FILTERS, (row) => String(row.country), (row) => Number(row.roles));
  assert.equal(ranked.length, rows.now.length);
  for (const entry of ranked) {
    const before = rows.before.find((row) => row.country === entry.key);
    assert.equal(entry.before, before ? Number(before.roles) : null, entry.key);
    assert.equal(entry.now, Number(entry.row.roles));
  }
});

test("a technology's share of a year is its job posts out of the year's job posts, counted a second way", () => {
  const years = yearPair();
  const series = stackSeries(DEFAULT_FILTERS);
  assert.ok(series.length > 10);
  for (let position = 1; position < series.length; position++) assert.ok((series[position - 1].now ?? 0) >= (series[position].now ?? 0), "most named this year first");
  const first = series[0];
  const named = metricRows(metrics["technology-trend"]).filter((row) => row.role_family === "all" && row.scope === "all" && row.technology === first.technology && String(row.month).startsWith(years.now));
  const posts = named.reduce((count, row) => count + Number(row.job_posts), 0);
  assert.equal(first.posts.now, posts);
  const whole = total(yearSeries("monthly-volume", DEFAULT_FILTERS, "job_posts").now);
  assert.ok(first.now !== null && Math.abs(first.now - (100 * posts) / whole) < 1e-9);
  assert.equal(first.monthly.now.length, 12);
  for (const value of [...first.monthly.now, ...first.monthly.before]) assert.ok(value === null || (value >= 0 && value <= 100));
});

test("an open newest month is named in words, and a closed one is not", () => {
  const months = [
    { month: "2025-12", complete: true, hours_open: 800 },
    { month: "2026-12", complete: false, hours_open: 138 },
  ];
  const open = { ...metricIndex, posts_ingested_at: "2026-12-07T09:44:55Z", months };
  assert.deepEqual(openMonth(open), { position: 11, name: "Dec", readUpTo: "7 Dec" });
  assert.equal(yearsLine(open), "2026 up to 7 Dec, against all of 2025.");
  assert.equal(soFar(open), " so far");
  // The same thread once it has closed: no word about it anywhere.
  const closed = { ...open, months: months.map((entry) => ({ ...entry, complete: true })) };
  assert.equal(openMonth(closed), null);
  assert.equal(yearsLine(closed), "2026 against 2025.");
  assert.equal(soFar(closed), "");
});

test("a card title names hiring without the place", () => {
  assert.equal(hiringSubject(DEFAULT_FILTERS, true), "Hiring");
  assert.equal(hiringSubject({ ...DEFAULT_FILTERS, role_family: "backend" }, true), "Backend hiring");
});

test("a change in points is worked out from the two shares as they are printed", () => {
  // 51.44% and 52.04% are printed 51.4% and 52.0%: 0.6 points, not the 0.7 of the unrounded numbers.
  assert.equal(pointsBetween(51.44, 52.04), -0.6);
  assert.equal(pointsBetween(9.74, 8.04), 1.7);
  assert.equal(pointsBetween(70.24, 71.64), -1.4);
  // Both printed 28.3%: no change.
  assert.equal(pointsBetween(28.34, 28.26), 0);
  // Printed 3.0% and 3.1%: a tenth of a point, not "no change".
  assert.equal(pointsBetween(3.04, 3.06), -0.1);
  assert.equal(pointsBetween(null, 3), null);
  assert.equal(pointsBetween(3, null), null);
});
