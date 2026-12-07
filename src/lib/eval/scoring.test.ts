/**
 * Tests for the eval scorer: cases where the right score is known in advance.
 *
 *   pnpm test
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { postExtractionSchema, type PostExtraction, type RoleExtraction } from "../extraction/schema";
import { canonicalTechnology } from "../normalize/technology";
import {
  ENFORCE_BARS_FROM_CASES,
  PASS_BARS,
  pairRoles,
  sameSite,
  scorePredictions,
  titleSimilarity,
  urlDomain,
  type FieldResult,
  type ScoreReport,
} from "./scoring";

function role(overrides: Partial<RoleExtraction> = {}): RoleExtraction {
  return {
    title: "Software Engineer",
    role_family: "software_general",
    seniority: [],
    employment_types: ["full_time"],
    years_experience_min: null,
    work_modes: ["onsite"],
    locations: [{ city: "London", country: "GB" }],
    remote_scope: null,
    remote_regions: [],
    timezone_requirement: null,
    visa_sponsorship: "not_stated",
    salary: null,
    equity_mentioned: false,
    bonus_mentioned: false,
    stack_required: [],
    stack_nice_to_have: [],
    nice_to_have_skills: [],
    ai_signal: "none",
    ...overrides,
  };
}

function post(roles: RoleExtraction[], overrides: Partial<PostExtraction> = {}): PostExtraction {
  const value: PostExtraction = {
    is_job_post: true,
    company: { name: "Acme", url: "https://acme.com", description: null, industry: "developer_tools" },
    funding_stage: "not_stated",
    yc_batch: null,
    profitable_stated: false,
    contact_type: "application_link",
    ai_tool_use: "not_stated",
    company_stack: [],
    roles,
    ...overrides,
  };
  return postExtractionSchema.parse(value); // fixtures must be valid extractions
}

const NON_JOB = post([], {
  is_job_post: false,
  company: { name: null, url: null, description: null, industry: "not_stated" },
  contact_type: "not_stated",
});

function field(report: ScoreReport, name: string): FieldResult {
  const result = report.fields.find((item) => item.field === name);
  assert.ok(result, `no field called ${name}`);
  return result;
}

const SALARY = { min: 100000, max: 150000, currency: "USD", period: "year" } as const;

test("a perfect run scores 100% on every field that has something to measure", () => {
  const expected = post(
    [
      role({ title: "Senior Backend Engineer", seniority: ["senior"], salary: SALARY, stack_required: ["Go", "PostgreSQL"] }),
      role({ title: "Data Scientist", role_family: "data", ai_signal: "core_ml" }),
    ],
    { company_stack: ["AWS"], funding_stage: "series_a", yc_batch: "W22" },
  );
  const report = scorePredictions([
    { id: 1, expected, actual: structuredClone(expected) },
    { id: 2, expected: NON_JOB, actual: structuredClone(NON_JOB) },
  ]);
  assert.equal(report.mismatches.length, 0);
  assert.deepEqual(report.failedBars, []);
  for (const result of report.fields) {
    assert.equal(result.accuracy, 1, `${result.field} accuracy`);
    if (result.f1 !== null) assert.equal(result.f1, 1, `${result.field} F1`);
  }
});

test("answering 'no salary' everywhere looks accurate but scores zero on F1", () => {
  // Ten roles, two with a salary. The model never gives one.
  const expectedRoles = Array.from({ length: 10 }, (_, index) =>
    role({ title: `Engineer ${index}`, salary: index < 2 ? SALARY : null }),
  );
  const actualRoles = expectedRoles.map((item) => ({ ...item, salary: null }));
  const report = scorePredictions([{ id: 1, expected: post(expectedRoles), actual: post(actualRoles) }]);
  const salary = field(report, "roles.salary");
  assert.equal(salary.accuracy, 0.8); // the inflated number
  assert.equal(salary.recall, 0);
  assert.equal(salary.f1, 0); // the number the bar uses
  assert.equal(salary.labelled, 2);
  assert.equal(salary.passed, false);
});

test("an invented value counts against precision", () => {
  const expected = post([role()]);
  const actual = post([role({ salary: SALARY })], { yc_batch: "S19", funding_stage: "seed" });
  const report = scorePredictions([{ id: 1, expected, actual }]);
  for (const name of ["roles.salary", "yc_batch", "funding_stage"]) {
    const result = field(report, name);
    assert.equal(result.fp, 1, name);
    assert.equal(result.precision, 0, name);
    assert.equal(result.recall, null, name); // nothing was labelled, so recall has nothing to measure
  }
});

test("remote with no place given is 'not stated', so guessing worldwide is an invented value", () => {
  const remote = (remote_scope: "worldwide" | "not_stated") => post([role({ work_modes: ["remote"], locations: [], remote_scope })]);
  const report = scorePredictions([
    { id: 1, expected: remote("not_stated"), actual: remote("worldwide") }, // guessed
    { id: 2, expected: remote("worldwide"), actual: remote("worldwide") }, // stated and found
    { id: 3, expected: remote("not_stated"), actual: remote("not_stated") }, // correctly left open
  ]);
  const scope = field(report, "roles.remote_scope");
  assert.equal(scope.labelled, 1);
  assert.equal(scope.fp, 1);
  assert.equal(scope.precision, 0.5);
  assert.equal(scope.recall, 1);
});

test("salary is all or nothing: a wrong currency is a miss and an invented value at once", () => {
  const expected = post([role({ salary: SALARY })]);
  const actual = post([role({ salary: { ...SALARY, currency: "CAD" } })]);
  const salary = field(scorePredictions([{ id: 1, expected, actual }]), "roles.salary");
  assert.deepEqual([salary.tp, salary.fp, salary.fn], [0, 1, 1]);
});

test("titles pair despite abbreviations and spelling variants", () => {
  assert.equal(titleSimilarity("Sr. Backend Eng", "Senior Backend Engineer"), 1);
  assert.equal(titleSimilarity("Full-Stack Developer", "Fullstack Dev"), 1);
  assert.equal(titleSimilarity("Front End Engineer", "Frontend Engineer"), 1);
  assert.ok(titleSimilarity("Data Scientist", "Account Executive") < 0.5);

  const pairing = pairRoles(
    ["Senior Backend Engineer", "Data Scientist", "Engineering Manager"],
    ["Eng Manager", "Sr. Backend Eng", "Data Scientist"],
  );
  assert.deepEqual(pairing.pairs, [
    [0, 1],
    [1, 2],
    [2, 0],
  ]);
  assert.deepEqual([pairing.missed, pairing.extra], [[], []]);
});

test("a post with one role on each side pairs whatever the titles say", () => {
  const pairing = pairRoles(["Talented Developer"], ["Software Engineer"]);
  assert.deepEqual(pairing.pairs, [[0, 0]]);
});

test("matching titles pair one to one, in post order", () => {
  // The Riskified case: two openings whose titles differ only by a hyphen.
  const titles = ["Full Stack Engineer", "Senior Full-Stack Engineer", "Full-Stack Engineer"];
  const pairing = pairRoles(titles, titles);
  assert.deepEqual(pairing.pairs, [
    [0, 0],
    [1, 1],
    [2, 2],
  ]);
});

test("dropping half the roles fails the pairing bar even when the kept roles are perfect", () => {
  const all = ["Backend Engineer", "Data Scientist", "Product Designer", "Account Executive"].map((title) => role({ title }));
  const report = scorePredictions([{ id: 1, expected: post(all), actual: post(all.slice(0, 2)) }]);
  const pairing = field(report, "roles");
  assert.equal(pairing.precision, 1);
  assert.equal(pairing.recall, 0.5);
  assert.ok(Math.abs((pairing.f1 ?? 0) - 2 / 3) < 1e-9);
  assert.equal(pairing.passed, false);
  assert.equal(field(report, "roles.role_family").accuracy, 1); // kept roles are still right
  assert.ok(report.failedBars.includes("roles"));
});

test("technology aliases and letter case do not cost points", () => {
  assert.equal(canonicalTechnology("Postgres"), "PostgreSQL");
  assert.equal(canonicalTechnology("NextJS"), "Next.js");
  assert.equal(canonicalTechnology("BPF"), "eBPF");
  assert.equal(canonicalTechnology("d3"), "D3.js");
  assert.equal(canonicalTechnology("Amazon S3"), "S3"); // the vendor in front is dropped
  assert.equal(canonicalTechnology("AWS Lambda"), "Lambda");
  assert.equal(canonicalTechnology("AWS"), "AWS");
  assert.equal(canonicalTechnology("Amazon Web Services"), "AWS");
  assert.equal(canonicalTechnology("Rust"), "Rust"); // unknown names pass through
  assert.equal(canonicalTechnology("agentic workflows"), "AI Agents"); // the four AI building blocks have one name each
  assert.equal(canonicalTechnology("retrieval-augmented generation"), "RAG");
  assert.equal(canonicalTechnology("MCP servers"), "MCP");
  assert.equal(canonicalTechnology("eval suites"), "Evals");

  const expected = post([role({ stack_required: ["PostgreSQL", "Next.js", "Node.js", "Kubernetes"] })], {
    company_stack: ["AWS", "TypeScript"],
  });
  const actual = post([role({ stack_required: ["postgres", "NextJS", "node", "k8s"] })], {
    company_stack: ["Amazon Web Services", "TS"],
  });
  const report = scorePredictions([{ id: 1, expected, actual }]);
  assert.equal(field(report, "roles.stack_required").f1, 1);
  assert.equal(field(report, "company_stack").f1, 1);
});

test("AI tool use is scored on the posts that say something: a missed one and an invented one both count", () => {
  const silent = post([role()]);
  const asks = post([role()], { ai_tool_use: "required" });
  const result = (expected: PostExtraction, actual: PostExtraction) =>
    field(scorePredictions([{ id: 1, expected, actual }]), "ai_tool_use");

  assert.equal(result(silent, silent).f1, null); // nothing to find, nothing found: not counted
  assert.equal(result(asks, asks).f1, 1);
  assert.deepEqual([result(asks, silent).fn, result(asks, silent).fp], [1, 0]); // missed
  assert.deepEqual([result(silent, asks).fn, result(silent, asks).fp], [0, 1]); // invented
  const wrongLevel = result(asks, post([role()], { ai_tool_use: "mentioned" }));
  assert.deepEqual([wrongLevel.fn, wrongLevel.fp], [1, 1]); // found, but the wrong level
});

test("list fields give partial credit as F1", () => {
  const expected = post([role({ stack_required: ["Python", "React", "PostgreSQL", "Docker"] })]);
  const actual = post([role({ stack_required: ["Python", "React", "Redis"] })]);
  const stack = field(scorePredictions([{ id: 1, expected, actual }]), "roles.stack_required");
  assert.deepEqual([stack.tp, stack.fp, stack.fn], [2, 1, 2]);
  assert.ok(Math.abs((stack.f1 ?? 0) - 4 / 7) < 1e-9); // precision 2/3, recall 2/4
});

test("company URL compares the domain only; company name ignores case and punctuation", () => {
  assert.equal(urlDomain("https://www.Bun.sh/careers?ref=hn"), "bun.sh");
  const expected = post([role()], { company: { name: "Beautiful.ai", url: "https://bun.sh", description: null, industry: "other" } });
  const actual = post([role()], {
    company: { name: "beautiful ai", url: "http://www.bun.sh/jobs", description: "anything", industry: "other" },
  });
  const report = scorePredictions([{ id: 1, expected, actual }]);
  assert.equal(field(report, "company.name").accuracy, 1);
  assert.equal(field(report, "company.url").f1, 1);
  // A subdomain is the same site; a different company is not.
  assert.equal(sameSite("hi.telli.com", "telli.com"), true);
  assert.equal(sameSite("nottelli.com", "telli.com"), false);
});

test("a job post taken for a non-job, and the reverse, both show up", () => {
  const job = post([role()]);
  const report = scorePredictions([
    { id: 1, expected: NON_JOB, actual: job }, // non-job comment missed
    { id: 2, expected: job, actual: NON_JOB }, // real job thrown away
  ]);
  const isJob = field(report, "is_job_post");
  assert.equal(isJob.accuracy, 0);
  assert.deepEqual([isJob.tp, isJob.fp, isJob.fn], [0, 1, 1]);
  const pairing = field(report, "roles");
  assert.deepEqual([pairing.tp, pairing.fp, pairing.fn], [0, 1, 1]); // one invented role, one missed role
});

test("an output the schema rejects scores as wrong on every field", () => {
  const expected = post([role({ salary: SALARY })], { yc_batch: "W22" });
  const report = scorePredictions([{ id: 1, expected, actual: null }]);
  assert.equal(report.invalidOutputs, 1);
  assert.equal(field(report, "is_job_post").accuracy, 0);
  assert.equal(field(report, "yc_batch").recall, 0);
  assert.equal(field(report, "roles").recall, 0);
});

test("the pass bars are the ones agreed before the first model run", () => {
  assert.deepEqual(PASS_BARS, {
    is_job_post: { metric: "accuracy", bar: 0.95 },
    company_stack: { metric: "f1", bar: 0.8 },
    roles: { metric: "f1", bar: 0.9 },
    "roles.role_family": { metric: "accuracy", bar: 0.9 },
    "roles.work_modes": { metric: "f1", bar: 0.9 },
    "roles.salary": { metric: "f1", bar: 0.9 },
    "roles.stack_required": { metric: "f1", bar: 0.8 },
    "roles.ai_signal": { metric: "accuracy", bar: 0.9 },
  });
  assert.equal(ENFORCE_BARS_FROM_CASES, 40);
});
