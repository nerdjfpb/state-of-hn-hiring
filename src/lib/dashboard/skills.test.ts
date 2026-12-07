import assert from "node:assert/strict";
import { test } from "node:test";
import { metrics } from "../metrics/files";
import { COVERED_BY, gains, HOMES_BY_HAND, homesOf, isMatch, median, MIN_PAID, MIN_ROLES, mostNamed, path, previewOf, readSkillRoles, SECOND_HOMES, skillReport, stackFromQuery, stackToQuery, standing, starterOf, suggest, winsOf, type SkillRole } from "./skills";
import { yearPair } from "./years";

/** A hand-made role. Left out: this year, backend, remote worldwide, no pay. */
const role = (skills: string[], more: Partial<SkillRole> = {}): SkillRole => ({ year: "2026", family: "backend", scope: "remote_worldwide", pay: null, skills, company: null, ...more });
const times = (count: number, make: () => SkillRole): SkillRole[] => Array.from({ length: count }, make);
const stackOf = (...names: string[]) => new Set(names);
const YEARS = { now: "2026", before: "2025" };
const ALL = { role_family: "all", scope: "all" };

test("a role matches when the stack holds at least half of its technologies, and at least one", () => {
  assert.equal(isMatch(1, 1), true);
  assert.equal(isMatch(2, 1), true); // one of two is half
  assert.equal(isMatch(3, 1), false); // one of three is under half
  assert.equal(isMatch(3, 2), true);
  assert.equal(isMatch(5, 2), false);
  assert.equal(isMatch(5, 3), true);
  assert.equal(isMatch(4, 0), false);
  assert.equal(isMatch(0, 0), false); // a role that names nothing never matches
});

test("the median is the middle value, or the mean of the two middle values", () => {
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

test("standing counts the matches, the roles one technology short, and the pay of the matches", () => {
  const roles = [
    role(["A", "B"], { pay: 100 }), // matches: one of two
    role(["A", "B", "C"]), // one short: one of three, two of three would match
    role(["A", "B", "C", "D", "E"]), // not close: two of five would still be under half
    role(["X"]), // one short: it names one technology and the stack lacks it
  ];
  const result = standing(roles, stackOf("A"));
  assert.deepEqual({ roles: result.roles, matched: result.matched, oneShort: result.oneShort }, { roles: 4, matched: 1, oneShort: 2 });
  // One salary is too few for a median.
  assert.equal(result.paid, 1);
  assert.equal(result.pay, null);

  const paid = times(MIN_PAID, () => role(["A"], { pay: 0 })).map((entry, position) => ({ ...entry, pay: 100 + position * 10 }));
  assert.equal(standing(paid, stackOf("A")).pay, 120);
  // A role that does not match adds nothing to the pay, even when it states one.
  assert.equal(standing([...paid, role(["Z"], { pay: 999 })], stackOf("A")).pay, 120);
});

test("gains ranks what adding one technology would win", () => {
  const roles = [role(["A", "B", "C"]), role(["A", "B", "C"]), role(["A", "D", "E"]), role(["B"])];
  const ranked = gains(roles, stackOf("A"));
  // B wins three roles. C and D and E follow: most roles won, then most roles that name it, then the name.
  assert.deepEqual(
    ranked.map((entry) => [entry.skill, entry.gain, entry.named]),
    [
      ["B", 3, 3],
      ["C", 2, 2],
      ["D", 1, 1],
      ["E", 1, 1],
    ],
  );
  assert.ok(!ranked.some((entry) => entry.skill === "A"), "a technology of the stack is not offered");
});

test("the path picks each step with the earlier steps already in the stack", () => {
  const roles = [...times(4, () => role(["A"])), ...times(3, () => role(["A", "B", "C"])), ...times(3, () => role(["D"])), role(["B"])];
  // With an empty stack A wins 4 roles and D wins 3, so D is the runner-up.
  assert.deepEqual(
    gains(roles, stackOf())
      .slice(0, 2)
      .map((entry) => entry.skill),
    ["A", "D"],
  );
  // With A in the stack, B wins the three "A, B, C" roles and the one "B" role: 4, ahead of D.
  assert.deepEqual(path(roles, stackOf(), 5), [
    { skill: "A", matched: 4, companies: 0 },
    { skill: "B", matched: 8, companies: 0 },
    { skill: "D", matched: 11, companies: 0 },
  ]);
  // A step also counts the companies with a match, each once.
  const firms = [role(["A"], { company: 1 }), role(["A"], { company: 1 }), role(["B"], { company: 2 })];
  assert.deepEqual(path(firms, stackOf()), [
    { skill: "A", matched: 2, companies: 1 },
    { skill: "B", matched: 3, companies: 2 },
  ]);
  // Every role matches after three steps, so the path ends there though five steps were asked for.
  assert.deepEqual(path(roles, stackOf("A", "B", "C", "D")), []);
});

test("a report keeps to the filters, and states no share on too few roles", () => {
  const all = [
    ...times(MIN_ROLES, () => role(["A", "B"])),
    ...times(MIN_ROLES - 1, () => role(["A"], { family: "frontend" })),
    ...times(MIN_ROLES, () => role(["A", "B", "C"], { year: "2025" })),
  ];
  const backend = skillReport(all, YEARS, { role_family: "backend", scope: "all" }, ["A"]);
  assert.deepEqual(backend.roles, { now: MIN_ROLES, before: MIN_ROLES });
  assert.equal(backend.enough, true);
  assert.equal(backend.match.now, 100);
  assert.equal(backend.match.before, 0); // one of three is under half
  assert.equal(backend.short.before, 100);
  assert.deepEqual(backend.mine, [{ skill: "A", now: 100, before: 100 }]);
  // The list by kind of role leaves the role filter out, and drops a kind with too few roles.
  assert.deepEqual(
    backend.families.map((entry) => entry.family),
    ["backend"],
  );

  const frontend = skillReport(all, YEARS, { role_family: "frontend", scope: "all" }, ["A"]);
  assert.equal(frontend.enough, false);
  assert.equal(frontend.match.now, null);
  assert.deepEqual(frontend.next, []);
  assert.deepEqual(frontend.path, []);

  // Another work mode has no roles at all.
  assert.equal(skillReport(all, YEARS, { role_family: "all", scope: "onsite_or_hybrid" }, ["A"]).roles.now, 0);
});

test("the figure beside a technology is the roles it would win", () => {
  // 40 roles of this year: 10 name A, 20 name A and B and C, 10 name D. And some of last year, which must not count.
  const all = [...times(10, () => role(["A"])), ...times(20, () => role(["A", "B", "C"])), ...times(10, () => role(["D"])), ...times(30, () => role(["B"], { year: "2025" }))];
  const wins = winsOf(all, YEARS, ALL, ["A"]);
  // With A the stack matches 10 of 40. B wins the 20 "A, B, C" roles. So does C. D wins 10.
  assert.deepEqual([...wins].sort(), [
    ["B", 20],
    ["C", 20],
    ["D", 10],
  ]);
  assert.ok(!wins.has("A"), "a technology of the stack has no figure");

  // The figure of the best technology is the first step of the path: the two agree.
  const report = skillReport(all, YEARS, ALL, ["A"]);
  assert.equal(wins.get(report.next[0].skill), report.next[0].roles);
  assert.equal(report.path[1].matched - report.path[0].matched, wins.get(report.path[1].skill!));
  assert.equal(report.matched + wins.get("D")!, skillReport(all, YEARS, ALL, ["A", "D"]).matched);

  // The filters apply, and too few roles give no figures at all.
  assert.equal(winsOf(all, YEARS, { role_family: "frontend", scope: "all" }, ["A"]).size, 0);
  assert.equal(winsOf(all.slice(0, MIN_ROLES - 1), YEARS, ALL, ["A"]).size, 0);
});

test("companies are counted once, and a role with no company named is left out", () => {
  const roles = [
    role(["A"], { company: 1 }), // matches
    role(["B"], { company: 1 }), // the same company again, no match
    role(["B"], { company: 2 }),
    role(["A"]), // matches, but names no company
  ];
  const result = standing(roles, stackOf("A"));
  assert.deepEqual({ matched: result.matched, companies: result.companies, companiesMatched: result.companiesMatched }, { matched: 2, companies: 2, companiesMatched: 1 });
});

test("the home of a technology is the kind of role whose companies name it most often", () => {
  let last = 0;
  const firm = () => ++last; // a new company each time
  const all = [
    // 10 companies hire frontend: all name R, 2 name P as well.
    ...times(8, () => role(["R"], { family: "frontend", company: firm() })),
    ...times(2, () => role(["R", "P"], { family: "frontend", company: firm() })),
    // 40 companies hire backend: 12 name P and S (30%), 4 name R (10%), 24 name G.
    ...times(12, () => role(["P", "S"], { family: "backend", company: firm() })),
    ...times(4, () => role(["R"], { family: "backend", company: firm() })),
    ...times(24, () => role(["G"], { family: "backend", company: firm() })),
    // One more frontend company posts the same S role 30 times. It is one company.
    ...times(30, () => role(["S"], { family: "frontend", company: 999 })),
    // A kind that was not asked for never becomes a home.
    ...times(30, () => role(["R", "Q"], { family: "other", company: firm() })),
    role(["Rare"], { family: "backend", company: firm() }),
    // A role with no company named is not counted.
    ...times(20, () => role(["Nameless"], { family: "backend" })),
  ];
  const homes = homesOf(all, ["frontend", "backend"]);
  assert.equal(homes.get("R"), "frontend"); // 10 of 11 companies, against 4 of 41
  assert.equal(homes.get("P"), "backend"); // 12 of 41 (29%), against 2 of 11 (18%)
  assert.equal(homes.get("G"), "backend");
  // Counted in roles S would be frontend (30 of 40 roles). Counted in companies it is 1 of 11, against 12 of 41.
  assert.equal(homes.get("S"), "backend");
  assert.equal(homes.has("Q"), false, "named only by a kind that was not asked for");
  assert.equal(homes.has("Rare"), false, "too few companies name it");
  assert.equal(homes.has("Nameless"), false, "no company is named");
  // The share decides, not the count: 3 of 10 frontend companies beat 6 of 40 backend companies.
  const lopsided = [
    ...times(3, () => role(["X"], { family: "frontend", company: firm() })),
    ...times(7, () => role(["Y"], { family: "frontend", company: firm() })),
    ...times(6, () => role(["X"], { family: "backend", company: firm() })),
    ...times(34, () => role(["Y"], { family: "backend", company: firm() })),
  ];
  assert.equal(homesOf(lopsided, ["frontend", "backend"], 5).get("X"), "frontend");
});

test("a starting stack holds only what belongs to its kind of role, the most named first", () => {
  // Frontend roles name React and CSS, and also Python and SQL: the whole stack of the company.
  const all = [
    ...times(10, () => role(["React", "Python", "SQL"], { family: "frontend" })),
    ...times(6, () => role(["CSS", "Python"], { family: "frontend" })),
    ...times(3, () => role(["Vue"], { family: "frontend" })),
    ...times(9, () => role(["React", "Python"], { family: "data" })),
    ...times(40, () => role(["Vue"], { family: "frontend", year: "2025" })),
  ];
  const homes = new Map([
    ["React", "frontend"],
    ["CSS", "frontend"],
    ["Vue", "frontend"],
    ["Python", "data"],
    ["SQL", "data"],
  ]);
  // Python is the most named in frontend roles (16) and is left out: its home is data. Last year's roles do not count.
  assert.deepEqual(starterOf(all, "2026", "frontend", homes, 5, {}), ["React", "CSS", "Vue"]);
  assert.deepEqual(starterOf(all, "2026", "frontend", homes, 2, {}), ["React", "CSS"]);
  // Data roles name React too, and it is not theirs.
  assert.deepEqual(starterOf(all, "2026", "data", homes, 5, {}), ["Python"]);
  // A second home lets a technology into one more kind of role.
  assert.deepEqual(starterOf(all, "2026", "frontend", homes, 5, { Python: ["frontend"] }), ["Python", "React", "CSS", "Vue"]);
  assert.deepEqual(starterOf(all, "2026", "mobile", homes), []);
});

test("the search box offers the names that start with the text first, then the names that hold it", () => {
  const names = ["JavaScript", "Java", "React", "React Native", "Node.js", "Django", "FastAPI", "Next.js"];
  const none = new Set<string>();
  // "ja" starts JavaScript and Java, and is inside Django. The order given (the most named first) is kept in each group.
  assert.deepEqual(suggest(names, "ja", none), ["JavaScript", "Java", "Django"]);
  // Capital letters and spaces around the text do not matter.
  assert.deepEqual(suggest(names, "  REACT ", none), ["React", "React Native"]);
  // A name already in the stack is not offered again.
  assert.deepEqual(suggest(names, "react", new Set(["React"])), ["React Native"]);
  // No text, no list; a text nothing holds, no list.
  assert.deepEqual(suggest(names, "  ", none), []);
  assert.deepEqual(suggest(names, "cobol", none), []);
  // The list stops at the limit, and a name that starts with the text is never pushed out by one that only holds it.
  assert.deepEqual(suggest(names, "s", none, 2), ["JavaScript", "Node.js"]);
  assert.deepEqual(suggest(["xa", "xb", "a1", "a2", "a3"], "a", none, 2), ["a1", "a2"]);
  // A name is found without its dots, dashes and spaces, the way it is typed on a phone.
  assert.deepEqual(suggest(names, "nextjs", none), ["Next.js"]);
  assert.deepEqual(suggest(names, "node js", none), ["Node.js"]);
  assert.deepEqual(suggest(names, "react-native", none), ["React Native"]);
  // Only dots, dashes and spaces are dropped. Another sign is part of the name: "c++" is not "C" or "C#".
  assert.deepEqual(suggest(["C", "C++", "C#", ".NET"], "c++", none), ["C++"]);
  assert.deepEqual(suggest(["C", "C++", "C#", ".NET"], ".net", none), [".NET"]);
  assert.deepEqual(suggest(names, "++", none), []);
});

test("a stack survives the trip through an address", () => {
  const known = ["C++", "C#", "AI Agents", "Node.js", "Python"];
  const stack = ["C++", "C#", "AI Agents", "Node.js"];
  const query = stackToQuery(stack);
  assert.equal(query, "C%2B%2B,C%23,AI%20Agents,Node.js");
  // Read back the way the page reads it.
  assert.deepEqual(stackFromQuery(new URLSearchParams(`stack=${query}`).get("stack"), known), stack);
  // Capital letters do not matter; an unknown name and a repeat are dropped.
  assert.deepEqual(stackFromQuery("python, PYTHON,cobolish,node.js", known), ["Python", "Node.js"]);
  assert.deepEqual(stackFromQuery(null, known), []);
  assert.deepEqual(stackFromQuery("", known), []);
});

test("the saved file: every role names a technology, and no name would break an address or a headline", () => {
  const years = yearPair();
  const roles = readSkillRoles(metrics["skill-roles"]);
  assert.ok(roles.length > 1000);
  for (const entry of roles) {
    assert.ok(entry.year === years.now || entry.year === years.before, `unexpected year ${entry.year}`);
    assert.ok(entry.skills.length > 0);
    assert.equal(new Set(entry.skills).size, entry.skills.length, "a role names a technology once");
  }
  // A comma separates the names in an address; braces mark the key words of a sentence.
  const odd = [...new Set(roles.flatMap((entry) => entry.skills))].filter((name) => /[,{}]/.test(name) || name !== name.trim() || name === "");
  assert.deepEqual(odd, []);
});

test("a preview counts a set of technologies together, before they are added", () => {
  // 40 roles of this year. With A the stack matches the 10 "A" roles.
  // B alone wins the 10 "A, B, C" roles. D alone wins nothing: a "B, D, E, F" role needs two of its four.
  const all = [
    ...times(10, () => role(["A"], { company: 1, pay: 100 })),
    ...times(10, () => role(["A", "B", "C"], { company: 2, pay: 200 })),
    ...times(12, () => role(["B", "D", "E", "F"], { family: "frontend", company: 3 })),
    ...times(8, () => role(["G"], { company: 4 })),
    ...times(30, () => role(["B"], { year: "2025" })),
  ];
  const alone = previewOf(all, YEARS, ALL, ["A"], ["B"])!;
  assert.deepEqual({ matched: alone.matched, gained: alone.gained, share: alone.share }, { matched: 20, gained: 10, share: 50 });
  assert.deepEqual([alone.companies, alone.companiesGained], [2, 1]);
  assert.equal(alone.pay, 150, "the median of ten at 100 and ten at 200");
  assert.deepEqual(alone.byFamily, [{ family: "backend", gained: 10 }]);

  // It is the figure printed beside the technology, counted a second way.
  assert.equal(alone.gained, winsOf(all, YEARS, ALL, ["A"]).get("B"));
  assert.equal(previewOf(all, YEARS, ALL, ["A"], ["D"])!.gained, 0);

  // Together, B and D also win the 12 "B, D, E, F" roles: more than the sum of the two alone.
  const both = previewOf(all, YEARS, ALL, ["A"], ["B", "D"])!;
  assert.equal(both.gained, 22);
  assert.equal(both.matched, 32);
  assert.deepEqual(both.byFamily, [
    { family: "frontend", gained: 12 },
    { family: "backend", gained: 10 },
  ]);
  assert.deepEqual(both.add, ["B", "D"]);

  // Nothing to add, or something the stack already holds, changes nothing.
  for (const add of [[], ["A"]]) {
    const same = previewOf(all, YEARS, ALL, ["A"], add)!;
    assert.deepEqual([same.matched, same.gained, same.companiesGained, same.byFamily.length], [10, 0, 0, 0]);
  }
  // The filters apply, and too few roles give no preview.
  assert.equal(previewOf(all, YEARS, { role_family: "frontend", scope: "all" }, ["A"], ["B"]), null);
  assert.equal(previewOf(all.slice(0, MIN_ROLES - 1), YEARS, ALL, ["A"], ["B"]), null);
});

test("the saved file: the report of the example stack adds up", () => {
  const years = yearPair();
  const roles = readSkillRoles(metrics["skill-roles"]);
  const example = mostNamed(roles, years.now, 5);
  assert.equal(example.length, 5);
  const report = skillReport(roles, years, ALL, example);
  assert.equal(report.enough, true);

  // The matches, counted a second way: straight from the rule, without the helpers.
  const thisYear = roles.filter((entry) => entry.year === years.now);
  const matched = thisYear.filter((entry) => {
    const known = entry.skills.filter((skill) => example.includes(skill)).length;
    return known > 0 && known * 2 >= entry.skills.length;
  }).length;
  assert.equal(report.roles.now, thisYear.length);
  assert.equal(report.matched, matched);
  assert.equal(report.match.now, (100 * matched) / thisYear.length);

  for (const share of [report.match.now, report.match.before, report.short.now, report.short.before]) assert.ok(share !== null && share >= 0 && share <= 100);
  assert.ok(report.match.now + report.short.now! <= 100, "a role is a match or one short, never both");

  // What to add: nothing from the stack, best first, and each wins at least one role.
  assert.ok(report.next.length > 0);
  for (const [position, entry] of report.next.entries()) {
    assert.ok(!example.includes(entry.skill));
    assert.ok(entry.roles > 0);
    if (position > 0) assert.ok(entry.roles <= report.next[position - 1].roles);
  }

  // The path starts at the stack as it is, its first step is the best single addition, and it never falls.
  assert.equal(report.path[0].skill, null);
  assert.equal(report.path[0].share, report.match.now);
  assert.equal(report.path[1].skill, report.next[0].skill);
  assert.ok(Math.abs(report.path[1].share - (report.match.now + report.next[0].points)) < 1e-9);
  for (let step = 1; step < report.path.length; step++) {
    assert.ok(report.path[step].share > report.path[step - 1].share);
    assert.ok(report.path[step].matched > report.path[step - 1].matched);
    assert.ok(report.path[step].companies >= report.path[step - 1].companies, "a step never loses a company");
  }
  assert.equal(report.path[0].matched, report.matched);
  assert.equal(report.path[0].companies, report.companies.matched);

  // The figure beside a technology: the roles that one technology wins, counted a second way.
  const wins = winsOf(roles, years, ALL, example);
  for (const skill of mostNamed(roles, years.now, 30).filter((name) => !example.includes(name))) {
    const withIt = skillReport(roles, years, ALL, [...example, skill]).matched;
    assert.equal(withIt - report.matched, wins.get(skill) ?? 0, `the figure of ${skill} is off`);
  }

  // A preview of the best three: it is the report of the stack with the three in it, and no less than the best one alone.
  const three = report.next.slice(0, 3).map((entry) => entry.skill);
  const preview = previewOf(roles, years, ALL, example, three)!;
  const grown = skillReport(roles, years, ALL, [...example, ...three]);
  assert.equal(preview.matched, grown.matched);
  assert.equal(preview.share, grown.match.now);
  assert.equal(preview.companies, grown.companies.matched);
  assert.equal(preview.pay, grown.pay.now);
  assert.equal(preview.gained, grown.matched - report.matched);
  assert.equal(preview.companiesGained, grown.companies.matched - report.companies.matched);
  assert.equal(
    preview.byFamily.reduce((sum, entry) => sum + entry.gained, 0),
    preview.gained,
    "every gained role is of one kind",
  );
  assert.ok(preview.gained >= report.next[0].roles);
  assert.equal(previewOf(roles, years, ALL, example, [three[0]])!.gained, report.next[0].roles);

  // Companies: some have a match, none is counted twice, and a second count agrees.
  const withMatch = new Set(thisYear.filter((entry) => entry.company !== null && entry.skills.filter((skill) => example.includes(skill)).length * 2 >= entry.skills.length && entry.skills.some((skill) => example.includes(skill))).map((entry) => entry.company));
  assert.equal(report.companies.matched, withMatch.size);
  assert.equal(report.companies.all, new Set(thisYear.filter((entry) => entry.company !== null).map((entry) => entry.company)).size);
  assert.ok(report.companies.matched > 0 && report.companies.matched <= report.companies.all && report.companies.matched <= matched);

  // By kind of role: the kinds add up to no more than the year's roles, and their matches to the year's matches.
  assert.ok(report.families.reduce((sum, entry) => sum + entry.roles, 0) <= thisYear.length);
  assert.ok(report.families.reduce((sum, entry) => sum + entry.matched, 0) <= matched);
  for (const entry of report.families) assert.ok(entry.roles >= MIN_ROLES && entry.share >= 0 && entry.share <= 100);
});

test("a home set by hand beats the counted one, and null takes the home away", () => {
  let last = 0;
  const firm = () => ++last;
  const all = [
    // 20 DevOps companies: 12 name Sys, 12 name Tool. 20 backend companies: 10 name Sys, 10 name Tool. Counted, both live in DevOps.
    ...times(12, () => role(["Sys", "Tool"], { family: "devops", company: firm() })),
    ...times(8, () => role(["Other"], { family: "devops", company: firm() })),
    ...times(10, () => role(["Sys", "Tool"], { family: "backend", company: firm() })),
    ...times(10, () => role(["Other"], { family: "backend", company: firm() })),
    role(["Rare"], { family: "backend", company: firm() }),
  ];
  const counted = homesOf(all, ["devops", "backend"], 10, {});
  assert.equal(counted.get("Sys"), "devops");
  assert.equal(counted.get("Tool"), "devops");
  const placed = homesOf(all, ["devops", "backend"], 10, { Sys: "backend", Tool: null, Rare: "backend", Other: "mobile" });
  assert.equal(placed.get("Sys"), "backend");
  assert.equal(placed.has("Tool"), false, "a tool of every kind of role has no home");
  assert.equal(placed.has("Rare"), false, "too few companies name it: a home by hand does not bring it in");
  assert.equal(placed.get("Other"), counted.get("Other"), "a kind that is not on the map changes nothing");
});

test("in the saved data, the homes set by hand hold and name real technologies and real areas", () => {
  const roles = readSkillRoles(metrics["skill-roles"]);
  const areas = ["frontend", "backend", "ai_ml", "data", "devops_infra", "mobile"];
  const names = new Set(roles.flatMap((entry) => entry.skills));
  const homes = homesOf(roles, areas);
  for (const [skill, home] of Object.entries(HOMES_BY_HAND)) {
    assert.ok(names.has(skill), `${skill} is in no role: take it off the list`);
    if (home === null) assert.equal(homes.has(skill), false);
    else {
      assert.ok(areas.includes(home), `${home} is not an area of the map`);
      assert.equal(homes.get(skill), home);
    }
  }
  // The two the review found: C++ is not a DevOps skill, and Git is nobody's next step.
  assert.equal(homes.get("C++"), "backend");
  assert.equal(homes.has("Git"), false);
  // The count still decides the rest.
  assert.equal(homes.get("React"), "frontend");
  assert.equal(homes.get("Kubernetes"), "devops_infra");
});

test("in the saved data, a starting stack is five technologies of its own kind of role", () => {
  const years = yearPair();
  const roles = readSkillRoles(metrics["skill-roles"]);
  const areas = ["frontend", "backend", "ai_ml", "data", "devops_infra", "mobile"];
  const homes = homesOf(roles, areas);
  for (const area of areas) {
    const stack = starterOf(roles, years.now, area, homes);
    assert.equal(stack.length, 5, area);
    for (const skill of stack) assert.ok(homes.get(skill) === area || (SECOND_HOMES[skill] ?? []).includes(area), `${skill} is not a technology of ${area}`);
  }
  // What the user saw and did not want (2026-12-07): the backend's database and the data team's language in the frontend stack.
  const frontend = starterOf(roles, years.now, "frontend", homes);
  for (const skill of ["Python", "PostgreSQL", "AWS"]) assert.ok(!frontend.includes(skill), `${skill} is in the frontend stack`);
  assert.ok(frontend.includes("React") && frontend.some((skill) => skill.includes("CSS")));
  // A second home names a real technology and a real area.
  const names = new Set(roles.flatMap((entry) => entry.skills));
  for (const [skill, extra] of Object.entries(SECOND_HOMES)) {
    assert.ok(names.has(skill), `${skill} is in no role`);
    for (const area of extra) assert.ok(areas.includes(area), area);
  }
  assert.ok(starterOf(roles, years.now, "ai_ml", homes).includes("Python"));
});

test("a technology the stack already covers is never the next step, and the match does not change", () => {
  const [[coveredName, [cover]]] = Object.entries(COVERED_BY) as [string, string[]][];
  // 30 roles name only the covered technology, 10 name another one. With the cover in the stack, the covered one would win the most.
  const all = [...times(10, () => role([cover])), ...times(30, () => role([coveredName])), ...times(10, () => role(["Zig"]))];
  assert.equal(gains(all, stackOf(cover))[0].skill, coveredName, "the figure beside it is still counted");
  assert.deepEqual(
    path(all, stackOf(cover)).map((step) => step.skill),
    ["Zig"],
  );
  // Without the cover in the stack it is a step like any other.
  assert.equal(path(all, stackOf("Zig"))[0].skill, coveredName);
  // The match is counted as before: the cover alone matches only the roles that name it.
  assert.equal(standing(all, stackOf(cover)).matched, 10);
  const report = skillReport(all, YEARS, ALL, [cover]);
  assert.ok(!report.next.some((entry) => entry.skill === coveredName));
});
