import assert from "node:assert/strict";
import { test } from "node:test";
import { levelsHeadline, stageTitle, topThreeTitle } from "./findings";
import { levelStepTitle, mostWantedTitle, noAiTitle, payExtremesTitle, quartersTitle, shareMoveTitle, topGroupTitle } from "./findings";
import { aiCompanyTitle, aiHeadline, aiProfileTitle, blockTitle, climbTitle, countryPayTitle, kindsTitle, levelMovesTitle, listWords, movesTitle, pairsTitle, payHeadline, payMarkTitle, reachedTitle, sameStackTitle, scopeGapTitle, stagePairTitle, stillLeadTitle, topPaidTitle, withinYearTitle, type PaidRow } from "./findings";
import { payChange, shownUsd } from "./figures";
import { aiToolsTitle, backTitle, capital, cityTitle, countryTitle, fractionWords, halfTotals, halvesChangeTitle, halvesTitle, inTen, isDip, juniorTitle, monthRange, payShownLine, payShownTitle, regionTitle, remoteByRoleTitle, rolesBackTitle, seasonTitle, stackTitle, steadyTitle, threadSizeTitle, timesWords, turnTitle, visaTitle, worldwideTitle } from "./findings";

const YEARS = { now: "2026", before: "2025" };
const share = (now: number | null, before: number | null, of = 1000) => ({ now, before, of: { now: of, before: of } });
/** Twelve months that are all the same number. */
const flat = (value: number | null) => Array.from({ length: 12 }, () => value);

test("a ratio is said in plain words, and never rounded up by more than a little", () => {
  assert.equal(timesWords(4.7), "nearly 5×");
  assert.equal(timesWords(4.95), "5×");
  assert.equal(timesWords(5.05), "5×");
  assert.equal(timesWords(2.3), "over 2×");
  assert.equal(timesWords(2.5), "over 2×");
  assert.equal(timesWords(2.6), "nearly 3×");
});

test("the month chart says when the second half of the year went worse or better than the first", () => {
  // Last year 100 a month. This year 95 a month to June, then 70: -5% and -30%.
  const slowed = { now: [...flat(95).slice(0, 6), ...flat(70).slice(0, 6)], before: flat(100) };
  assert.equal(halvesTitle(slowed, "Hiring"), "Hiring slowed sharply after June");
  // -5% and -18%: slower, but not sharply.
  assert.equal(halvesTitle({ now: [...flat(95).slice(0, 6), ...flat(82).slice(0, 6)], before: flat(100) }, "Backend hiring"), "Backend hiring slowed after June");
  // +0% and +20%.
  assert.equal(halvesTitle({ now: [...flat(100).slice(0, 6), ...flat(120).slice(0, 6)], before: flat(100) }, "Hiring"), "Hiring picked up after June");
  // The same change in both halves is no finding.
  assert.equal(halvesTitle({ now: flat(80), before: flat(100) }, "Hiring"), "Job posts by month");
});

test("the month chart makes no claim from a short or a thin second half", () => {
  // Only two months of the second half are in the data.
  const short = { now: [...flat(95).slice(0, 6), 50, 50, null, null, null, null], before: flat(100) };
  assert.equal(halvesTitle(short, "Hiring"), "Job posts by month");
  // Three job posts a month last year: under 20 in a half.
  assert.equal(halvesTitle({ now: [...flat(3).slice(0, 6), ...flat(1).slice(0, 6)], before: flat(3) }, "Hiring"), "Job posts by month");
});

test("the AI tools card says how many times the share grew, and stays plain when it did not move", () => {
  assert.equal(aiToolsTitle(share(12.4, 2.64)), "AI tool mentions grew nearly 5×");
  assert.equal(aiToolsTitle(share(6, 5)), "AI tool mentions rose");
  assert.equal(aiToolsTitle(share(3, 0)), "AI tool mentions rose");
  assert.equal(aiToolsTitle(share(4, 6)), "AI tool mentions fell");
  assert.equal(aiToolsTitle(share(5.2, 5)), "AI tools in job posts");
  assert.equal(aiToolsTitle(share(50, 10, 12)), "AI tools in job posts");
  assert.equal(aiToolsTitle(share(null, 10)), "AI tools in job posts");
});

test("the pay card says more or fewer, and its line gives both years out of 100", () => {
  assert.equal(payShownTitle(share(26.4, 20.7)), "More roles now show the pay");
  assert.equal(payShownLine(share(26.4, 20.7), YEARS), "26 in 100 roles named a salary in 2026, up from 21 in 2025.");
  assert.equal(payShownTitle(share(20, 26)), "Fewer roles show the pay");
  assert.equal(payShownLine(share(20, 26), YEARS), "20 in 100 roles named a salary in 2026, down from 26 in 2025.");
  assert.equal(payShownTitle(share(21.2, 20.8)), "Roles that show the pay");
  assert.equal(payShownLine(share(21.2, 20.8), YEARS), "21 in 100 roles named a salary in 2026, the same as in 2025.");
  assert.equal(payShownLine(share(null, null), YEARS), "How many of every 100 roles name a salary.");
});

test("the remote card says one in how many, and a share above a third is said out of 100", () => {
  assert.equal(worldwideTitle(share(9.7, 8)), "Only 1 in 10 remote roles is worldwide");
  assert.equal(worldwideTitle(share(24, 8)), "Only 1 in 4 remote roles is worldwide");
  assert.equal(worldwideTitle(share(60, 8)), "60 in 100 remote roles are worldwide");
  assert.equal(worldwideTitle(share(0, 8)), "Remote from anywhere");
  assert.equal(worldwideTitle(share(9.7, 8, 10)), "Remote from anywhere");
});

test("the stack card names the biggest gain and the biggest loss", () => {
  assert.equal(stackTitle([{ technology: "AI Agents" }, { technology: "Evals" }], [{ technology: "Vue" }]), "AI Agents rose most, Vue fell most");
  assert.equal(stackTitle([{ technology: "Rust" }], []), "Rust rose most");
  assert.equal(stackTitle([], []), "What moved in the stack");
});

test("the levels card counts junior roles out of 100", () => {
  assert.equal(juniorTitle(share(1.6, 1.7)), "Only 2 in 100 roles ask for a junior");
  assert.equal(juniorTitle(share(1.2, 1.7)), "Only 1 in 100 roles asks for a junior");
  assert.equal(juniorTitle(share(0.3, 1.7)), "Almost no role asks for a junior");
  assert.equal(juniorTitle(share(8, 1.7)), "8 in 100 roles ask for a junior");
  assert.equal(juniorTitle(share(null, 1.7)), "Roles by level");
});

// ---- The Year page ----

test("the change chart names the month after which the year stayed below", () => {
  // Down, down, down, up, up, then down to the end: the real shape of 2026.
  const posts = { now: [90, 99, 90, 107, 103, 85, 77, 70, 82, 71, 57, 47], before: flat(100) };
  assert.equal(turnTitle(posts, YEARS), "Every month after May was below 2025");
  assert.equal(turnTitle({ now: flat(80), before: flat(100) }, YEARS), "Every month was below 2025");
  assert.equal(turnTitle({ now: flat(120), before: flat(100) }, YEARS), "Every month was above 2025");
  assert.equal(turnTitle({ now: [90, 90, 90, 90, 90, 90, 90, 90, 110, 120, 130, 140], before: flat(100) }, YEARS), "Every month after August was above 2025");
  // Only two months at the end are on one side: no finding.
  assert.equal(turnTitle({ now: [90, 110, 90, 110, 90, 110, 90, 110, 90, 110, 90, 90], before: flat(100) }, YEARS), "Change by month");
  // A year that has only begun.
  assert.equal(turnTitle({ now: [90, 80, null, null, null, null, null, null, null, null, null, null], before: flat(100) }, YEARS), "Change by month");
});

test("a half of the year is added up over the months both years have", () => {
  const series = { now: [10, 20, 30, 40, 50, 60, 70, 80, null, null, null, null], before: flat(100) };
  assert.deepEqual(halfTotals(series, 0), { now: 210, before: 600 });
  assert.deepEqual(halfTotals(series, 6), { now: 150, before: 200 });
  assert.deepEqual(halfTotals({ now: flat(null), before: flat(100) }, 6), { now: null, before: null });
});

test("the two halves are said as one title", () => {
  assert.equal(halvesChangeTitle(-4.8, -33.7), "Down 5% to June, down 34% after");
  assert.equal(halvesChangeTitle(3.2, -12), "Up 3% to June, down 12% after");
  assert.equal(halvesChangeTitle(0.2, 8), "Flat to June, up 8% after");
  assert.equal(halvesChangeTitle(-4.8, null), "The two halves of the year");
});

test("a slow month is one that is below average in three years of four, by 5% or more", () => {
  const month = (name: string, value: number, yearsBelow: number) => ({ name, value, yearsBelow, years: 13 });
  const months = [month("January", -17.5, 10), month("April", -2.7, 8), month("May", 7.6, 4), month("September", -9.6, 11), month("December", -1, 9)];
  assert.deepEqual(months.filter(isDip).map((entry) => entry.name), ["January", "September"]);
  assert.equal(seasonTitle(months), "January and September are the slow months");
  assert.equal(seasonTitle([month("January", -17.5, 10), month("May", 7.6, 4)]), "January is the slow month");
  assert.equal(seasonTitle([month("May", 7.6, 4)]), "Slow months, busy months");
});

test("a part of a whole is a plain fraction only when it is close to one", () => {
  assert.equal(fractionWords(0.36), "a third");
  assert.equal(fractionWords(0.26), "a quarter");
  assert.equal(fractionWords(0.5), "half");
  assert.equal(fractionWords(0.41), "41%");
});

test("the long view compares this year's average thread with the largest year's", () => {
  const averages = [{ year: "2021", average: 914.7 }, { year: "2025", average: 371.8 }, { year: "2026", average: 329.4 }];
  assert.equal(threadSizeTitle(averages, "2026"), "A 2026 thread is a third the size of 2021's");
  assert.equal(threadSizeTitle([{ year: "2025", average: 300 }, { year: "2026", average: 329 }], "2026"), undefined);
  assert.equal(threadSizeTitle([{ year: "2026", average: 329 }], "2026"), undefined);
});

test("who came back, and the roles listed again, are counted in the title", () => {
  assert.equal(backTitle(62.6, YEARS), "63% of 2025's companies posted again within a year");
  assert.equal(backTitle(null, YEARS), undefined);
  assert.equal(rolesBackTitle(271), "271 roles were listed again a year later");
  assert.equal(rolesBackTitle(1), undefined);
});

// ---- Shares in plain words, and the Remote page ----

test("a share is said as so many in ten", () => {
  assert.equal(inTen(62.9), "over 6 in 10");
  assert.equal(inTen(28.3), "nearly 3 in 10");
  assert.equal(inTen(70.2), "7 in 10");
  assert.equal(inTen(49.5), "5 in 10");
  assert.equal(capital(inTen(62.9)), "Over 6 in 10");
});

test("a share that stayed near a round number all year is said so", () => {
  const months = [54.2, 46.9, 50.6, 51.5, 53.9, 50.1, 51.7, 46.6, 54.5, 51.5, 52.6, 54.8];
  assert.equal(monthRange(months), "47–55%");
  assert.equal(monthRange([null, null]), "–");
  assert.equal(steadyTitle(share(51.4, 52, 6999), months, "Remote roles", "Remote roles by month"), "Remote roles stayed near 50% all year");
  // One month far from the rest: no claim.
  assert.equal(steadyTitle(share(51.4, 52, 6999), [...months.slice(0, 11), 62], "Remote roles", "Remote roles by month"), "Remote roles by month");
  // Too few roles for a month to mean much.
  assert.equal(steadyTitle(share(51.4, 52, 150), months, "Remote roles", "Remote roles by month"), "Remote roles by month");
  assert.equal(steadyTitle(share(51.4, 52, 6999), months.slice(0, 4), "Remote roles", "Remote roles by month"), "Remote roles by month");
});

test("the place cards name the first place, with the right whole", () => {
  assert.equal(regionTitle({ share: 67.5, of: 2522, name: "the United States" }), "Two thirds of limited remote roles name the United States");
  assert.equal(regionTitle({ share: 41, of: 2522, name: "Canada" }), "41% of limited remote roles name Canada");
  assert.equal(regionTitle({ share: 67.5, of: 12, name: "the United States" }), undefined);
  assert.equal(regionTitle(undefined), undefined);
  assert.equal(countryTitle({ share: 48.1, of: 6999, name: "the United States" }), "48% of all roles are tied to the United States");
  assert.equal(countryTitle({ share: 6, of: 6999, name: "Germany" }), undefined);
  const cities = [{ name: "San Francisco", share: 19.6 }, { name: "New York", share: 16.7 }, { name: "London", share: 5.6 }];
  assert.equal(cityTitle(cities, 6999), "San Francisco and New York are far ahead of every other city");
  assert.equal(cityTitle([{ name: "Berlin", share: 30 }, { name: "Munich", share: 9 }, { name: "Hamburg", share: 8 }], 500), "Berlin is far ahead of every other city");
  assert.equal(cityTitle([{ name: "Berlin", share: 12 }, { name: "Munich", share: 9 }, { name: "Hamburg", share: 8 }], 500), undefined);
  assert.equal(cityTitle(cities.slice(0, 2), 6999), undefined);
});

test("the visa card says how much the share that rules a visa out grew", () => {
  assert.equal(visaTitle(share(3.01, 1.45), YEARS), "Roles that rule out a visa doubled in 2026");
  assert.equal(visaTitle(share(3.6, 1.45), YEARS), "Roles that rule out a visa more than doubled in 2026");
  assert.equal(visaTitle(share(7, 1.45), YEARS), "Roles that rule out a visa grew nearly 5× in 2026");
  assert.equal(visaTitle(share(4, 3), YEARS), "More roles rule out a visa in 2026");
  assert.equal(visaTitle(share(1.5, 3), YEARS), "Fewer roles rule out a visa in 2026");
  assert.equal(visaTitle(share(3, 3.1), YEARS), "Visa sponsorship");
  assert.equal(visaTitle(share(null, 3), YEARS), "Visa sponsorship");
});

test("remote work by kind of role names the most and the least remote", () => {
  const row = (label: string, now: number | null, roles = 300) => ({ label, now, of: { now: roles, before: roles } });
  assert.equal(remoteByRoleTitle([row("Sales and marketing", 68.2), row("Backend", 59.2), row("AI and ML", 40.7)]), "Sales and marketing roles are the most remote, AI and ML the least");
  // A kind of role with few roles is not named.
  assert.equal(remoteByRoleTitle([row("Mobile", 90, 40), row("Sales and marketing", 68.2), row("Backend", 59.2), row("AI and ML", 40.7)]), "Sales and marketing roles are the most remote, AI and ML the least");
  // All about the same: no finding.
  assert.equal(remoteByRoleTitle([row("Backend", 52), row("Frontend", 50), row("Data", 48)]), "Remote work by kind of role");
  assert.equal(remoteByRoleTitle([row("Backend", 52), row("Frontend", 30)]), "Remote work by kind of role");
});

// ---- Pay, Technology, AI, Levels ----

test("the quarter chart counts the quarters above or below last year", () => {
  const quarter = (now: number | null, before: number | null) => ({ now, before });
  assert.equal(quartersTitle([quarter(180, 175), quarter(179, 180), quarter(186, 179), quarter(188, 180)], YEARS), "Median pay was above 2025 in 3 of 4 quarters");
  assert.equal(quartersTitle([quarter(180, 175), quarter(181, 180), quarter(186, 179), quarter(188, 180)], YEARS), "Median pay was above 2025 in every quarter");
  assert.equal(quartersTitle([quarter(170, 175), quarter(171, 180), quarter(176, 179), quarter(null, 180)], YEARS), "Median pay was below 2025 in all 3 quarters");
  assert.equal(quartersTitle([quarter(180, 175), quarter(179, 180), quarter(170, 179), quarter(188, 180)], YEARS), "Median pay by quarter");
  assert.equal(quartersTitle([quarter(180, 175), quarter(null, 180), quarter(null, 179), quarter(188, 180)], YEARS), "Median pay by quarter");
});

test("a pay ranking names the top and the bottom, when they are apart", () => {
  const pay = (label: string, median: number | null, count = 60) => ({ label, median, count });
  const rows = [pay("AI and ML", 200000), pay("Engineering management", 215000), pay("Sales and marketing", 160000)];
  assert.equal(payExtremesTitle(rows, "Pay by role"), "Engineering management pays the most, sales and marketing the least");
  assert.equal(payExtremesTitle([...rows, pay("AI and ML research", 100000)], "Pay by role"), "Engineering management pays the most, AI and ML research the least");
  assert.equal(payExtremesTitle([pay("Onsite or hybrid", 190000), pay("Remote, worldwide", 165000), pay("Remote, limited to a region", 175000)], "Pay by work mode", false), "Onsite or hybrid roles pay the most");
  assert.equal(payExtremesTitle(rows.slice(0, 2), "Pay by role"), "Pay by role");
  assert.equal(payExtremesTitle([pay("A", 180000), pay("B", 178000), pay("C", 176000)], "Pay by role"), "Pay by role");
  assert.equal(payExtremesTitle([pay("A", null), pay("B", 178000), pay("C", 100000)], "Pay by role"), "Pay by role");
  // A median of 8 salaries is not named: the next one down is.
  assert.equal(payExtremesTitle([pay("Mobile", 260000, 8), ...rows], "Pay by role"), "Engineering management pays the most, sales and marketing the least");
  assert.equal(levelStepTitle(179000, 224000, 150), "Staff and above pay $45K more than senior roles");
  assert.equal(levelStepTitle(179000, 170000, 150), undefined);
  assert.equal(levelStepTitle(null, 224000, 150), undefined);
  assert.equal(levelStepTitle(179000, 224000, 9), undefined);
});

test("the most wanted technologies are named with their share", () => {
  const rows = [{ label: "Python", now: 25.2 }, { label: "TypeScript", now: 24.6 }, { label: "React", now: 22 }];
  assert.equal(mostWantedTitle(rows, 3190, "The 12 most wanted"), "Python and TypeScript are each in a quarter of job posts");
  assert.equal(mostWantedTitle([{ label: "Python", now: 41 }, { label: "SQL", now: 30 }], 400, "The 12 most wanted"), "Python is the most wanted, in 41% of job posts");
  assert.equal(mostWantedTitle(rows, 12, "The 12 most wanted"), "The 12 most wanted");
  assert.equal(mostWantedTitle([], 3190, "The 12 most wanted"), "The 12 most wanted");
});

test("the AI cards say how many roles have no AI, and when a share moved", () => {
  assert.equal(noAiTitle(share(40.2, 47.1)), "Only 4 in 10 roles have no AI in them");
  assert.equal(noAiTitle(share(43, 47.1)), "Over 4 in 10 roles have no AI in them");
  assert.equal(noAiTitle(share(62, 70)), "How much AI is in the role");
  assert.equal(noAiTitle(share(40.2, 47.1, 10)), "How much AI is in the role");
  assert.equal(shareMoveTitle(share(12.6, 9.7), "Applied AI roles", "Applied AI roles by month"), "Applied AI roles rose to 13% of roles");
  assert.equal(shareMoveTitle(share(8, 9.7), "Applied AI roles", "Applied AI roles by month"), "Applied AI roles fell to 8% of roles");
  assert.equal(shareMoveTitle(share(9.9, 9.7), "Applied AI roles", "Applied AI roles by month"), "Applied AI roles by month");
});

test("the largest group of companies is named, but never Other", () => {
  assert.equal(topGroupTitle([{ label: "AI and ML", now: 12.5 }, { label: "Fintech", now: 11.4 }], 3190), "AI and ML companies post the most");
  assert.equal(topGroupTitle([{ label: "Other", now: 30 }], 3190), undefined);
  assert.equal(topGroupTitle([{ label: "AI and ML", now: 12.5 }], 10), undefined);
  assert.equal(topGroupTitle([], 3190), undefined);
});

// ---- Pay, Technology, AI: the second pass ----

const paidRow = (label: string, median: number | null, before: number | null = null, count = 100, countBefore = 100): PaidRow => ({ label, median, before, count, countBefore });

test("a dollar change is worked out from the two amounts as they are printed", () => {
  // $185,000 and $178,600 are printed "$185K" and "$179K": 6 on 179 is 3.4%, not the 3.6% of the exact amounts.
  assert.equal(payChange(185_000, 178_600)?.toFixed(1), "3.4");
  // $178,500 is printed "$179K": against "$180K" it is 0.6% down.
  assert.equal(payChange(178_500, 180_000)?.toFixed(1), "-0.6");
  assert.equal(payChange(null, 180_000), null);
  assert.equal(shownUsd(223_750), 224_000);
});

test("names are joined as a sentence would", () => {
  assert.equal(listWords(["Python"]), "Python");
  assert.equal(listWords(["Python", "Go"]), "Python and Go");
  assert.equal(listWords(["Python", "Go", "Rust"]), "Python, Go and Rust");
  // A name with "and" in it needs the comma before the last "and".
  assert.equal(listWords(["engineering management", "AI and ML", "product"]), "engineering management, AI and ML, and product");
});

test("the pay headline names the level that rose most, and only a level with enough salaries", () => {
  const levels = [paidRow("staff", 223_750, 200_000), paidRow("senior", 178_500, 180_000), paidRow("junior", 130_000, 165_000, 39, 45)];
  assert.equal(payHeadline({ now: 185_000, before: 178_600 }, levels, YEARS), "Median pay rose to $185K, with staff roles up the most");
  // The level that rose most has 8 salaries: it is not named.
  assert.equal(payHeadline({ now: 185_000, before: 178_600 }, [paidRow("staff", 223_750, 200_000, 8, 100)], YEARS), "Median pay rose to $185K in 2026");
  assert.equal(payHeadline({ now: 180_000, before: 178_600 }, levels, YEARS), "Median pay held near $180K in 2026");
  assert.equal(payHeadline({ now: 160_000, before: 178_600 }, levels, YEARS), "Median pay fell to $160K in 2026");
  assert.equal(payHeadline({ now: null, before: 178_600 }, levels, YEARS), undefined);
});

test("the quarter chart says when pay climbed through the second half, and counts quarters otherwise", () => {
  const quarters = [{ now: 180_000, before: 175_000 }, { now: 178_500, before: 180_000 }, { now: 185_500, before: 178_500 }, { now: 187_500, before: 180_000 }];
  assert.equal(climbTitle(quarters, YEARS), "Median pay climbed through the second half of 2026");
  // The fourth quarter is below the third: the plain count of quarters is used.
  assert.equal(climbTitle([quarters[0], quarters[1], quarters[3], quarters[2]], YEARS), "Median pay was above 2025 in 3 of 4 quarters");
});

test("pay by role names the roles at a round mark, and leaves a thin row out", () => {
  const rows = [paidRow("Engineering management", 215_000), paidRow("AI and ML", 200_000), paidRow("Product", 200_000), paidRow("Backend", 175_000), paidRow("Design", 165_000)];
  assert.equal(payMarkTitle(rows, "Pay by role"), "Engineering management, AI and ML, and product pay $200K or more");
  // A top row with 8 salaries is not counted: the mark is then $200K with two roles.
  assert.equal(payMarkTitle([paidRow("Security", 260_000, null, 8), ...rows.slice(1)], "Pay by role"), "AI and ML and product pay $200K or more");
  // Every role is over the mark: no finding there, so the top and the bottom are named.
  assert.equal(payMarkTitle([paidRow("A", 240_000), paidRow("B", 230_000), paidRow("C", 220_000), paidRow("D", 210_000)], "Pay by role"), "A pays the most, D the least");
});

test("pay by level says which level rose and which fell", () => {
  const levels = [paidRow("junior", 130_000, 165_000, 39, 45), paidRow("mid-level", 125_500, 167_500, 51, 31), paidRow("senior", 178_500, 180_000), paidRow("staff", 223_750, 200_000)];
  assert.equal(levelMovesTitle(levels), "Staff pay rose 12%, junior and mid-level pay fell");
  // Nothing fell by 3%: no such title.
  assert.equal(levelMovesTitle([paidRow("senior", 178_500, 180_000), paidRow("staff", 223_750, 200_000)]), undefined);
  // A level with 12 salaries last year is not named.
  assert.equal(levelMovesTitle([paidRow("junior", 130_000, 165_000, 39, 12), paidRow("staff", 223_750, 200_000)]), undefined);
});

test("pay by work mode, technology and country name a gap in dollars or the top three", () => {
  assert.equal(scopeGapTitle(paidRow("Onsite or hybrid", 190_000), paidRow("Remote, worldwide", 165_000)), "Onsite or hybrid roles pay $25K more than worldwide remote roles");
  assert.equal(scopeGapTitle(paidRow("Onsite or hybrid", 190_000), paidRow("Remote, worldwide", 165_000, null, 9)), undefined);
  const tech = [paidRow("AI Agents", 186_216), paidRow("Python", 185_000), paidRow("Kubernetes", 185_000), paidRow("Rust", 182_000), paidRow("React", 171_250), paidRow("Go", 165_000)];
  assert.equal(topPaidTitle(tech, "Pay by technology"), "AI Agents, Python and Kubernetes pay the most");
  // The third and the fourth are level: only the two above them are named.
  assert.equal(topPaidTitle([...tech.slice(0, 2), paidRow("Kubernetes", 182_000), ...tech.slice(3)], "Pay by technology"), "AI Agents and Python pay the most");
  assert.equal(topPaidTitle(tech.slice(0, 4), "Pay by technology"), "Pay by technology");
  assert.equal(countryPayTitle([paidRow("the United States", 200_000, null, 953), paidRow("the United Kingdom", 148_652, null, 80), paidRow("Germany", 113_570, null, 50)]), "Roles in the United States pay $51K more than in the United Kingdom");
});

test("a monthly share that reached a round mark for the first time is said with its month", () => {
  const now = [24.9, 22.6, 24, 22.9, 25.1, 23.4, 23.6, 33, 31.7, 31, 33.7, 28.9];
  assert.equal(reachedTitle(share(26.4, 20.7), { now, before: flat(21) }, "Roles that show the pay", "plain"), "Roles that show the pay passed 30% in August");
  // Last year already had a month at 30%.
  assert.equal(reachedTitle(share(26.4, 20.7), { now, before: [...flat(21).slice(0, 11), 30.5] }, "Roles that show the pay", "plain"), "plain");
  // Only two months reached it.
  assert.equal(reachedTitle(share(26.4, 20.7), { now: [...flat(24).slice(0, 10), 31, 32], before: flat(21) }, "Roles that show the pay", "plain"), "plain");
});

test("the technology cards name what leads, what moved, and how few tools make the pairs", () => {
  const rows = [{ label: "Python", now: 25.2, before: 24.5 }, { label: "TypeScript", now: 24.6, before: 24.6 }, { label: "React", now: 22, before: 22.7 }, { label: "PostgreSQL", now: 18.2, before: 15.3 }];
  assert.equal(stillLeadTitle(rows, 3190, "plain"), "Python, TypeScript and React still lead");
  // PostgreSQL was in last year's first three: the first three changed.
  assert.equal(stillLeadTitle([rows[0], rows[1], { label: "React", now: 22, before: 12 }, rows[3]], 3190, "plain"), "Python and TypeScript are each in a quarter of job posts");
  assert.equal(movesTitle([{ technology: "AI Agents" }, { technology: "Evals" }, { technology: "PostgreSQL" }, { technology: "RAG" }], "rising", "2026"), "AI Agents, Evals and PostgreSQL rose the most");
  assert.equal(movesTitle([{ technology: "Vue" }, { technology: "Go" }], "falling", "2026"), "Vue and Go lost the most ground");
  assert.equal(movesTitle([], "falling", "2026"), "Falling in 2026");
  const five = ["React", "TypeScript", "PostgreSQL", "Python", "AWS"];
  const pairs = [[0, 1], [2, 1], [3, 1], [2, 0], [3, 0], [2, 3], [4, 3], [4, 2], [4, 1], [4, 0]].map(([a, b]) => [five[a], five[b]]);
  assert.equal(pairsTitle(pairs, "Common pairs"), "The top 10 pairs are made of just 5 technologies");
  assert.equal(pairsTitle(pairs.slice(0, 6), "Common pairs"), "Common pairs");
  assert.equal(stagePairTitle(["PostgreSQL + TypeScript", "React + TypeScript", "React + TypeScript", "React + TypeScript", "React + TypeScript", "AWS + Go"], "plain"), "React + TypeScript is the top pair at 4 of 6 stages");
  assert.equal(stagePairTitle(["A + B", "C + D", "E + F", "G + H"], "plain"), "plain");
});

test("the AI page says what grew, in the year and within it", () => {
  assert.equal(aiHeadline(share(12.35, 2.63), share(40.18, 47.11)), "AI tool mentions grew nearly 5×, and 6 in 10 roles are tied to AI");
  // Up by a fifth only: the plain headline of the page is used.
  assert.equal(aiHeadline(share(3.1, 2.6), share(40.18, 47.11)), undefined);
  assert.equal(withinYearTitle(9.6, 16.2, 1300, "AI tool mentions", "2026", "plain"), "AI tool mentions rose from 10% to 16% within 2026");
  assert.equal(withinYearTitle(9.6, 10.4, 1300, "AI tool mentions", "2026", "plain"), "plain");
  assert.equal(withinYearTitle(9.6, 16.2, 12, "AI tool mentions", "2026", "plain"), "plain");
  assert.equal(aiCompanyTitle(share(39.92, 36.16), "plain"), "4 in 10 roles are non-AI work at an AI company");
  assert.equal(aiCompanyTitle(share(12, 11), "plain"), "plain");
  assert.equal(kindsTitle(share(12.62, 9.7), share(7.29, 7.02), "plain"), "Applied AI roles grew while core ML roles stayed flat");
  assert.equal(kindsTitle(share(12.62, 9.7), share(5.1, 7.02), "plain"), "Applied AI roles grew while core ML roles shrank");
});

test("the AI cards on pay, building blocks and stacks say only what the rows hold", () => {
  const kinds = [
    { label: "Applied AI roles", median: 180_000, salaries: 278, remote: 50.8, roles: 883 },
    { label: "Core ML roles", median: 195_000, salaries: 84, remote: 32.7, roles: 510 },
    { label: "Non-AI roles at AI companies", median: 190_000, salaries: 668, remote: 48.6, roles: 2794 },
    { label: "Roles with no AI", median: 175_000, salaries: 753, remote: 57.6, roles: 2812 },
  ];
  assert.equal(aiProfileTitle(kinds, "plain"), "Core ML roles pay the most and are the least open to remote work");
  // Core ML has 9 salaries: its median is not ranked, and the least remote kind is another one.
  assert.equal(aiProfileTitle([kinds[0], { ...kinds[1], salaries: 9 }, kinds[2], kinds[3]], "plain"), "Non-AI roles at AI companies pay the most, core ML roles are the least open to remote work");
  assert.equal(aiProfileTitle(kinds.slice(0, 2), "plain"), "plain");
  assert.equal(blockTitle([{ label: "AI Agents", now: 11.97, before: 6.04 }], 3190, "plain"), "AI Agents: named in 12% of job posts, up from 6%");
  assert.equal(blockTitle([], 3190, "plain"), "plain");
  // The first of the list is in 1% of job posts: no finding.
  assert.equal(blockTitle([{ label: "PyTorch", now: 1.2, before: 0.8 }], 300, "plain"), "plain");
  assert.equal(sameStackTitle(["AI Agents", "Python", "TypeScript", "React", "PostgreSQL"], ["React", "TypeScript", "Python", "PostgreSQL", "AWS"], "plain"), "Applied AI roles name the same stack as other roles, plus AI Agents");
  assert.equal(sameStackTitle(["AI Agents", "Evals", "RAG", "Python", "MCP"], ["React", "TypeScript", "Python", "PostgreSQL", "AWS"], "plain"), "plain");
});

// ---- The Levels page, second pass ----

const sharedOf = (now: number | null, before: number | null, of = 5000) => ({ now, before, of: { now: of, before: of } });

test("the Levels headline says how many roles name no level, and what the rest ask for", () => {
  const mark = (words: string) => `{${words}}`;
  assert.equal(levelsHeadline(sharedOf(51.4, 50.8), sharedOf(57.0, 55.1), "2026", mark), "Half of 2026 roles name no level, and {57%} of the rest ask for a senior");
  // Not near a plain fraction: the share is printed.
  assert.equal(levelsHeadline(sharedOf(42, 40), sharedOf(61.6, 60), "2026"), "42% of 2026 roles name no level, and 62% of the rest ask for a senior");
  // Too few roles that name a level, or no figure: the page keeps its plain headline.
  assert.equal(levelsHeadline(sharedOf(51, 50), sharedOf(57, 55, 12), "2026"), undefined);
  assert.equal(levelsHeadline(sharedOf(null, 50), sharedOf(57, 55), "2026"), undefined);
  // Nearly every role names a level: "no level" is no finding.
  assert.equal(levelsHeadline(sharedOf(1.2, 2), sharedOf(8, 9), "2026"), undefined);
});

test("the stage title adds up pre-seed, seed and Series A, and falls back to the stage named most", () => {
  const stage = (key: string, label: string, now: number | null) => ({ key, label, now });
  const early = [stage("bootstrapped", "Bootstrapped", 21.6), stage("pre_seed", "Pre-seed", 18.3), stage("seed", "Seed", 15), stage("series_a", "Series A", 22.5), stage("series_b", "Series B", 13.5)];
  assert.equal(stageTitle(early, 547), "Over half of the posts that name a stage are pre-seed to Series A");
  // Bootstrapped is no round: it does not count as early.
  const late = [stage("bootstrapped", "Bootstrapped", 45), stage("seed", "Seed", 20), stage("series_a", "Series A", 20), stage("series_b", "Series B", 15)];
  assert.equal(stageTitle(late, 200), "Bootstrapped is the stage job posts name most");
  assert.equal(stageTitle(early, 12), undefined, "too few posts name a stage");
  assert.equal(stageTitle([], 200), undefined);
});

test("the industry title adds up the three largest industries", () => {
  const rows = [
    { label: "AI and ML", now: 12.5 },
    { label: "Fintech", now: 11.4 },
    { label: "Developer tools", now: 10.4 },
    { label: "Healthcare and biotech", now: 9.7 },
  ];
  assert.equal(topThreeTitle(rows, 3190), "AI and ML, fintech, and developer tools post a third of the jobs");
  assert.equal(topThreeTitle([{ label: "Fintech", now: 20 }, { label: "Security", now: 12 }, { label: "Education", now: 9 }], 400), "Fintech, security and education post 41% of the jobs");
  assert.equal(topThreeTitle(rows.slice(0, 2), 3190), undefined);
  assert.equal(topThreeTitle([rows[0], { label: "Other", now: 11 }, rows[2]], 3190), undefined, "\"Other\" is no industry to name");
  assert.equal(topThreeTitle(rows, 12), undefined);
});
