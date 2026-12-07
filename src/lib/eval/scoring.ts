/**
 * Scores a model's extractions against the hand-written labels.
 *
 * The rules, and the reason for each, are in evals/SCORING.md. In short:
 *   - One score per field, never one overall number.
 *   - Every field reports accuracy and precision / recall / F1. F1 counts only
 *     non-empty values, so a model that answers "nothing" everywhere cannot
 *     score well on a field that is empty in most posts.
 *   - Roles are paired by title similarity first. Role fields are scored on
 *     paired roles only; missed and extra roles are scored as their own field.
 *   - Technology names go through the alias map before they are compared.
 *
 * This module is pure: no file, database or network access.
 */
import type { PostExtraction, RoleExtraction } from "../extraction/schema";
import { technologyKey } from "../normalize/technology";

export type Metric = "accuracy" | "f1";

/** Pass bars are enforced from this many cases. Below it, they are a guide only. */
export const ENFORCE_BARS_FROM_CASES = 40;

/** Two role titles pair up only if their word overlap is at least this. */
export const ROLE_PAIR_MIN_SIMILARITY = 0.5;

/** The field name for the role-pairing score (missed and extra roles). */
export const ROLE_PAIRING_FIELD = "roles";

/** Running counts for one field. */
export class Tally {
  compared = 0; // comparisons made
  correct = 0; // comparisons that matched, including empty = empty
  tp = 0; // non-empty values (or list items) the model got right
  fp = 0; // non-empty values the model gave that are wrong or not in the label
  fn = 0; // non-empty label values the model missed or got wrong
}

interface Outcome {
  ok: boolean;
  expected: unknown;
  actual: unknown;
}

interface FieldRule<Source> {
  field: string;
  primary: Metric; // the metric the pass bar applies to
  bar: number | null;
  compare(tally: Tally, expected: Source, actual: Source | null): Outcome;
}

/**
 * A single-value field. `empty` says which value means "not stated"; those are
 * left out of precision, recall and F1.
 */
function scalar<Source, Value>(
  field: string,
  primary: Metric,
  get: (source: Source) => Value,
  options: { empty?: (value: Value) => boolean; equal?: (a: Value, b: Value) => boolean; bar?: number } = {},
): FieldRule<Source> {
  const empty = options.empty ?? (() => false);
  const equal = options.equal ?? ((a: Value, b: Value) => a === b);
  return {
    field,
    primary,
    bar: options.bar ?? null,
    compare(tally, expectedSource, actualSource) {
      const expected = get(expectedSource);
      const expectedEmpty = empty(expected);
      tally.compared++;
      if (actualSource === null) {
        if (!expectedEmpty) tally.fn++;
        return { ok: false, expected, actual: undefined };
      }
      const actual = get(actualSource);
      const actualEmpty = empty(actual);
      const ok = expectedEmpty || actualEmpty ? expectedEmpty && actualEmpty : equal(expected, actual);
      if (ok) {
        tally.correct++;
        if (!expectedEmpty) tally.tp++;
      } else {
        if (!actualEmpty) tally.fp++;
        if (!expectedEmpty) tally.fn++;
      }
      return { ok, expected, actual };
    },
  };
}

/** A list field, scored item by item. `key` turns an item into the text that is compared. */
function list<Source>(
  field: string,
  get: (source: Source) => string[],
  options: { key?: (item: string) => string; bar?: number } = {},
): FieldRule<Source> {
  const key = options.key ?? ((item: string) => item.trim().toLowerCase());
  return {
    field,
    primary: "f1",
    bar: options.bar ?? null,
    compare(tally, expectedSource, actualSource) {
      const expected = get(expectedSource);
      const expectedKeys = new Set(expected.map(key));
      tally.compared++;
      if (actualSource === null) {
        tally.fn += expectedKeys.size;
        return { ok: false, expected, actual: undefined };
      }
      const actual = get(actualSource);
      const actualKeys = new Set(actual.map(key));
      let shared = 0;
      for (const item of actualKeys) if (expectedKeys.has(item)) shared++;
      tally.tp += shared;
      tally.fp += actualKeys.size - shared;
      tally.fn += expectedKeys.size - shared;
      const ok = shared === expectedKeys.size && shared === actualKeys.size;
      if (ok) tally.correct++;
      return { ok, expected, actual };
    },
  };
}

/** "Acme, Inc." and "acme inc" compare as equal. */
export function looseText(value: string | null): string {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** "https://www.bun.sh/careers" becomes "bun.sh". */
export function urlDomain(url: string | null): string {
  return (url ?? "")
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "");
}

/** Two hosts are the same site when they match or one is a subdomain of the other: hi.telli.com and telli.com. */
export function sameSite(a: string, b: string): boolean {
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

const TITLE_PHRASES: [RegExp, string][] = [
  [/\bfull stack\b/g, "fullstack"],
  [/\bfront end\b/g, "frontend"],
  [/\bback end\b/g, "backend"],
  [/\bdev ops\b/g, "devops"],
];

const TITLE_WORDS: Record<string, string[]> = {
  sr: ["senior"],
  snr: ["senior"],
  jr: ["junior"],
  eng: ["engineer"],
  engr: ["engineer"],
  engineering: ["engineer"], // "Eng Manager" can mean either, so both forms become one word
  dev: ["developer"],
  mgr: ["manager"],
  swe: ["software", "engineer"],
  sde: ["software", "engineer"],
  ml: ["machine", "learning"],
  // Filler words carry no meaning for pairing.
  and: [],
  the: [],
  of: [],
  for: [],
  a: [],
  an: [],
};

/** The words of a title, with abbreviations spelt out: "Sr. Backend Eng" gives senior, backend, engineer. */
export function titleWords(title: string): string[] {
  let text = title
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();
  for (const [pattern, replacement] of TITLE_PHRASES) text = text.replace(pattern, replacement);
  return text
    .split(" ")
    .filter(Boolean)
    .flatMap((word) => TITLE_WORDS[word] ?? [word]);
}

/** Share of words two titles have in common, from 0 to 1. */
export function titleSimilarity(a: string, b: string): number {
  const wordsA = new Set(titleWords(a));
  const wordsB = new Set(titleWords(b));
  if (wordsA.size === 0 || wordsB.size === 0) return looseText(a) === looseText(b) ? 1 : 0;
  let shared = 0;
  for (const word of wordsA) if (wordsB.has(word)) shared++;
  return shared / (wordsA.size + wordsB.size - shared);
}

export interface RolePairing {
  pairs: [expectedIndex: number, actualIndex: number][];
  missed: number[]; // labelled roles with no partner
  extra: number[]; // model roles with no partner
}

/**
 * Pairs labelled roles with model roles, each used at most once. The most
 * similar titles pair first; ties go to roles in the same position in the post.
 * When both sides have exactly one role, they pair whatever the titles say.
 */
export function pairRoles(expectedTitles: string[], actualTitles: string[]): RolePairing {
  if (expectedTitles.length === 1 && actualTitles.length === 1) {
    return { pairs: [[0, 0]], missed: [], extra: [] };
  }
  const candidates: { expected: number; actual: number; similarity: number }[] = [];
  expectedTitles.forEach((expectedTitle, expected) => {
    actualTitles.forEach((actualTitle, actual) => {
      const similarity = titleSimilarity(expectedTitle, actualTitle);
      if (similarity >= ROLE_PAIR_MIN_SIMILARITY) candidates.push({ expected, actual, similarity });
    });
  });
  candidates.sort(
    (a, b) =>
      b.similarity - a.similarity ||
      Math.abs(a.expected - a.actual) - Math.abs(b.expected - b.actual) ||
      a.expected - b.expected,
  );

  const usedExpected = new Set<number>();
  const usedActual = new Set<number>();
  const pairs: [number, number][] = [];
  for (const candidate of candidates) {
    if (usedExpected.has(candidate.expected) || usedActual.has(candidate.actual)) continue;
    usedExpected.add(candidate.expected);
    usedActual.add(candidate.actual);
    pairs.push([candidate.expected, candidate.actual]);
  }
  pairs.sort((a, b) => a[0] - b[0]);
  return {
    pairs,
    missed: expectedTitles.map((_, index) => index).filter((index) => !usedExpected.has(index)),
    extra: actualTitles.map((_, index) => index).filter((index) => !usedActual.has(index)),
  };
}

const isNull = (value: unknown) => value === null;

/**
 * Post-level fields. For is_job_post the "non-empty" value is `false`, so its
 * precision, recall and F1 describe how well non-job comments are caught.
 */
const POST_RULES: FieldRule<PostExtraction>[] = [
  scalar("is_job_post", "accuracy", (post) => post.is_job_post, { empty: (value) => value, bar: 0.95 }),
  scalar("company.name", "accuracy", (post) => post.company.name, {
    empty: isNull,
    equal: (a, b) => looseText(a) === looseText(b),
  }),
  scalar("company.url", "f1", (post) => post.company.url, {
    empty: isNull,
    equal: (a, b) => sameSite(urlDomain(a), urlDomain(b)),
  }),
  scalar("company.industry", "accuracy", (post) => post.company.industry, {
    empty: (value) => value === "not_stated",
  }),
  scalar("funding_stage", "f1", (post) => post.funding_stage, { empty: (value) => value === "not_stated" }),
  scalar("yc_batch", "f1", (post) => post.yc_batch, { empty: isNull }),
  scalar("profitable_stated", "f1", (post) => post.profitable_stated, { empty: (value) => !value }),
  scalar("contact_type", "accuracy", (post) => post.contact_type, { empty: (value) => value === "not_stated" }),
  // Rare: most posts say nothing, so accuracy would look good for a model that never finds one. F1 counts only the posts that say something.
  scalar("ai_tool_use", "f1", (post) => post.ai_tool_use, { empty: (value) => value === "not_stated" }),
  list("company_stack", (post) => post.company_stack, { key: technologyKey, bar: 0.8 }),
];

function sameSalary(a: RoleExtraction["salary"], b: RoleExtraction["salary"]): boolean {
  if (a === null || b === null) return a === b;
  return a.min === b.min && a.max === b.max && a.currency === b.currency && a.period === b.period;
}

function locationText(location: RoleExtraction["locations"][number]): string {
  return `${location.city ?? "?"}, ${location.country ?? "?"}`;
}

/** Lower case, accents removed: "Zürich, CH" and "zurich, ch" compare as equal. */
function locationKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Role fields, scored on paired roles only. */
const ROLE_RULES: FieldRule<RoleExtraction>[] = [
  scalar("roles.title", "accuracy", (role) => role.title, {
    equal: (a, b) => titleWords(a).join(" ") === titleWords(b).join(" "),
  }),
  scalar("roles.role_family", "accuracy", (role) => role.role_family, { bar: 0.9 }),
  list("roles.seniority", (role) => role.seniority),
  list("roles.employment_types", (role) => role.employment_types),
  scalar("roles.years_experience_min", "f1", (role) => role.years_experience_min, { empty: isNull }),
  list("roles.work_modes", (role) => role.work_modes, { bar: 0.9 }),
  list("roles.locations", (role) => role.locations.map(locationText), { key: locationKey }),
  // "not_stated" is remote with no place given: it counts as empty, so guessing a scope is an invented value.
  scalar("roles.remote_scope", "f1", (role) => role.remote_scope, {
    empty: (value) => value === null || value === "not_stated",
  }),
  list("roles.remote_regions", (role) => role.remote_regions),
  // Wording is free text, so only "is one given?" is scored.
  scalar("roles.timezone_requirement", "f1", (role) => role.timezone_requirement, { empty: isNull, equal: () => true }),
  scalar("roles.visa_sponsorship", "f1", (role) => role.visa_sponsorship, { empty: (value) => value === "not_stated" }),
  scalar("roles.salary", "f1", (role) => role.salary, { empty: isNull, equal: sameSalary, bar: 0.9 }),
  scalar("roles.equity_mentioned", "f1", (role) => role.equity_mentioned, { empty: (value) => !value }),
  scalar("roles.bonus_mentioned", "f1", (role) => role.bonus_mentioned, { empty: (value) => !value }),
  list("roles.stack_required", (role) => role.stack_required, { key: technologyKey, bar: 0.8 }),
  list("roles.stack_nice_to_have", (role) => role.stack_nice_to_have, { key: technologyKey }),
  scalar("roles.ai_signal", "accuracy", (role) => role.ai_signal, { empty: (value) => value === "none", bar: 0.9 }),
];

const ROLE_PAIRING_BAR = 0.9;

/** Every pass bar, by field. Agreed before the first model run; see evals/SCORING.md. */
export const PASS_BARS: Record<string, { metric: Metric; bar: number }> = {};
for (const rule of POST_RULES) if (rule.bar !== null) PASS_BARS[rule.field] = { metric: rule.primary, bar: rule.bar };
PASS_BARS[ROLE_PAIRING_FIELD] = { metric: "f1", bar: ROLE_PAIRING_BAR };
for (const rule of ROLE_RULES) if (rule.bar !== null) PASS_BARS[rule.field] = { metric: rule.primary, bar: rule.bar };

export interface ScoredItem {
  id: number;
  expected: PostExtraction;
  /** null when the model gave no output, or one the schema rejects. */
  actual: PostExtraction | null;
}

export interface FieldResult {
  field: string;
  primary: Metric;
  bar: number | null;
  /** The primary metric's value; null when there was nothing to measure. */
  score: number | null;
  /** null when the field has no bar or nothing to measure. */
  passed: boolean | null;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  compared: number;
  /** Non-empty values in the labels: what recall is measured over. */
  labelled: number;
  tp: number;
  fp: number;
  fn: number;
}

export interface Mismatch {
  id: number;
  path: string;
  expected: unknown;
  actual: unknown;
}

export interface ScoreReport {
  cases: number;
  invalidOutputs: number;
  roles: { labelled: number; predicted: number; paired: number };
  fields: FieldResult[];
  mismatches: Mismatch[];
  /** False below ENFORCE_BARS_FROM_CASES: too few cases for the bars to be more than a guide. */
  barsEnforced: boolean;
  failedBars: string[];
}

function ratio(top: number, bottom: number): number | null {
  return bottom === 0 ? null : top / bottom;
}

function toResult(field: string, primary: Metric, bar: number | null, tally: Tally): FieldResult {
  const accuracy = ratio(tally.correct, tally.compared);
  const f1 = ratio(2 * tally.tp, 2 * tally.tp + tally.fp + tally.fn);
  const score = primary === "accuracy" ? accuracy : f1;
  return {
    field,
    primary,
    bar,
    score,
    passed: bar === null || score === null ? null : score >= bar,
    accuracy,
    precision: ratio(tally.tp, tally.tp + tally.fp),
    recall: ratio(tally.tp, tally.tp + tally.fn),
    f1,
    compared: tally.compared,
    labelled: tally.tp + tally.fn,
    tp: tally.tp,
    fp: tally.fp,
    fn: tally.fn,
  };
}

export function scorePredictions(items: ScoredItem[]): ScoreReport {
  const tallies = new Map<string, Tally>();
  const tallyFor = (field: string): Tally => {
    let tally = tallies.get(field);
    if (!tally) {
      tally = new Tally();
      tallies.set(field, tally);
    }
    return tally;
  };
  const mismatches: Mismatch[] = [];
  const roles = { labelled: 0, predicted: 0, paired: 0 };
  let invalidOutputs = 0;

  for (const item of items) {
    if (item.actual === null) invalidOutputs++;

    for (const rule of POST_RULES) {
      const outcome = rule.compare(tallyFor(rule.field), item.expected, item.actual);
      if (!outcome.ok) mismatches.push({ id: item.id, path: rule.field, expected: outcome.expected, actual: outcome.actual });
    }

    const expectedRoles = item.expected.roles;
    const actualRoles = item.actual?.roles ?? [];
    const pairing = pairRoles(
      expectedRoles.map((role) => role.title),
      actualRoles.map((role) => role.title),
    );
    roles.labelled += expectedRoles.length;
    roles.predicted += actualRoles.length;
    roles.paired += pairing.pairs.length;

    const pairingTally = tallyFor(ROLE_PAIRING_FIELD);
    pairingTally.compared++;
    pairingTally.tp += pairing.pairs.length;
    pairingTally.fp += pairing.extra.length;
    pairingTally.fn += pairing.missed.length;
    if (pairing.extra.length === 0 && pairing.missed.length === 0) pairingTally.correct++;
    for (const index of pairing.missed) {
      mismatches.push({ id: item.id, path: `roles[${index}]`, expected: expectedRoles[index].title, actual: "(no matching role)" });
    }
    for (const index of pairing.extra) {
      mismatches.push({ id: item.id, path: "roles (extra)", expected: "(no such role)", actual: actualRoles[index].title });
    }

    for (const [expectedIndex, actualIndex] of pairing.pairs) {
      for (const rule of ROLE_RULES) {
        const outcome = rule.compare(tallyFor(rule.field), expectedRoles[expectedIndex], actualRoles[actualIndex]);
        if (!outcome.ok) {
          mismatches.push({
            id: item.id,
            path: `roles[${expectedIndex}].${rule.field.replace(/^roles\./, "")}`,
            expected: outcome.expected,
            actual: outcome.actual,
          });
        }
      }
    }
  }

  const fields: FieldResult[] = [
    ...POST_RULES.map((rule) => toResult(rule.field, rule.primary, rule.bar, tallyFor(rule.field))),
    toResult(ROLE_PAIRING_FIELD, "f1", ROLE_PAIRING_BAR, tallyFor(ROLE_PAIRING_FIELD)),
    ...ROLE_RULES.map((rule) => toResult(rule.field, rule.primary, rule.bar, tallyFor(rule.field))),
  ];

  return {
    cases: items.length,
    invalidOutputs,
    roles,
    fields,
    mismatches,
    barsEnforced: items.length >= ENFORCE_BARS_FROM_CASES,
    failedBars: fields.filter((field) => field.passed === false).map((field) => field.field),
  };
}
