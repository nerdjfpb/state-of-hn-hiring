/**
 * Reads and writes evals/ground-truth.json, the hand-labelled eval set.
 *
 * The file has one fixed layout (see `formatGroundTruth`), so a save from the
 * review page and a hand edit produce the same text and git diffs stay small.
 */
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { postExtractionSchema, type PostExtraction, type RoleExtraction } from "../extraction/schema";
import { formatPath } from "./format-path";

export { formatPath };

export const GROUND_TRUTH_PATH = path.join(process.cwd(), "evals", "ground-truth.json");

/**
 * `tune` cases are scored while the prompt is being improved. `holdout` cases are
 * scored only at the end, so their result is not flattered by the tuning.
 */
export const EVAL_SPLITS = ["tune", "holdout"] as const;
export type EvalSplit = (typeof EVAL_SPLITS)[number];

/**
 * One hand-labelled post. `expected` is checked against the extraction schema
 * separately, so one bad label does not hide problems in the other cases.
 */
const caseSchema = z.strictObject({
  id: z.number().int().positive(), // HN comment ID
  url: z.url(),
  thread_month: z.string().regex(/^\d{4}-\d{2}$/),
  tags: z.array(z.string().min(1)).min(1), // tags[0] is "random" or "hard"
  status: z.enum(["draft", "verified"]), // only verified cases count towards the score
  split: z.enum(EVAL_SPLITS).default("tune"), // set by `pnpm eval:split --assign`
  notes: z.array(z.string()), // judgement calls worth a second look
  expected: z.unknown(),
});

const groundTruthSchema = z.strictObject({
  schema_version: z.string(),
  cases: z.array(caseSchema),
});

export type GroundTruthCase = z.infer<typeof caseSchema>;
export type GroundTruth = z.infer<typeof groundTruthSchema>;

export function readGroundTruthText(): string {
  return readFileSync(GROUND_TRUTH_PATH, "utf8");
}

export function parseGroundTruth(text: string): GroundTruth {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`evals/ground-truth.json is not valid JSON: ${(error as Error).message}`);
  }
  const result = groundTruthSchema.safeParse(parsed);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  ${formatPath(issue.path) || "(file)"}: ${issue.message}`);
    throw new Error(`evals/ground-truth.json has the wrong shape:\n${lines.join("\n")}`);
  }
  return result.data;
}

export function loadGroundTruth(): GroundTruth {
  return parseGroundTruth(readGroundTruthText());
}

/** A value on one line: `["a", "b"]`, `{ "min": 1, "max": 2 }`. */
function inline(value: unknown): string {
  if (Array.isArray(value)) return value.length === 0 ? "[]" : `[${value.map(inline).join(", ")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    return entries.length === 0 ? "{}" : `{ ${entries.map(([key, item]) => `${JSON.stringify(key)}: ${inline(item)}`).join(", ")} }`;
  }
  return JSON.stringify(value);
}

const pair = (key: string, value: unknown) => `${JSON.stringify(key)}: ${inline(value)}`;

/** One role as nine lines, with related fields sharing a line. */
function formatRole(role: RoleExtraction, indent: string): string {
  const lines = [
    [pair("title", role.title), pair("role_family", role.role_family)],
    [pair("seniority", role.seniority), pair("employment_types", role.employment_types), pair("years_experience_min", role.years_experience_min)],
    [pair("work_modes", role.work_modes), pair("locations", role.locations)],
    [pair("remote_scope", role.remote_scope), pair("remote_regions", role.remote_regions), pair("timezone_requirement", role.timezone_requirement)],
    [pair("visa_sponsorship", role.visa_sponsorship)],
    [pair("salary", role.salary), pair("equity_mentioned", role.equity_mentioned), pair("bonus_mentioned", role.bonus_mentioned)],
    [pair("stack_required", role.stack_required), pair("stack_nice_to_have", role.stack_nice_to_have)],
    [pair("nice_to_have_skills", role.nice_to_have_skills)],
    [pair("ai_signal", role.ai_signal)],
  ];
  return `${indent}{\n${lines.map((parts) => `${indent}  ${parts.join(", ")}`).join(",\n")}\n${indent}}`;
}

function formatExpected(expected: PostExtraction, indent: string): string {
  const inner = `${indent}  `;
  const company = expected.company;
  const roles =
    expected.roles.length === 0
      ? "[]"
      : `[\n${expected.roles.map((role) => formatRole(role, `${inner}  `)).join(",\n")}\n${inner}]`;
  return [
    "{",
    `${inner}${pair("is_job_post", expected.is_job_post)},`,
    `${inner}"company": {`,
    `${inner}  ${pair("name", company.name)},`,
    `${inner}  ${pair("url", company.url)},`,
    `${inner}  ${pair("description", company.description)},`,
    `${inner}  ${pair("industry", company.industry)}`,
    `${inner}},`,
    `${inner}${pair("funding_stage", expected.funding_stage)},`,
    `${inner}${pair("yc_batch", expected.yc_batch)},`,
    `${inner}${pair("profitable_stated", expected.profitable_stated)},`,
    `${inner}${pair("contact_type", expected.contact_type)},`,
    `${inner}${pair("ai_tool_use", expected.ai_tool_use)},`,
    `${inner}${pair("company_stack", expected.company_stack)},`,
    `${inner}"roles": ${roles}`,
    `${indent}}`,
  ].join("\n");
}

function formatCase(item: GroundTruthCase): string {
  const indent = "      ";
  const valid = postExtractionSchema.safeParse(item.expected);
  // A label the schema rejects is written out in full, so it can be fixed by hand.
  const expected = valid.success
    ? formatExpected(valid.data, indent)
    : JSON.stringify(item.expected, null, 2).replace(/\n/g, `\n${indent}`);
  const notes =
    item.notes.length === 0 ? "[]" : `[\n${item.notes.map((note) => `${indent}  ${JSON.stringify(note)}`).join(",\n")}\n${indent}]`;
  return [
    "    {",
    `${indent}${pair("id", item.id)},`,
    `${indent}${pair("url", item.url)},`,
    `${indent}${pair("thread_month", item.thread_month)},`,
    `${indent}${pair("tags", item.tags)},`,
    `${indent}${pair("status", item.status)},`,
    `${indent}${pair("split", item.split)},`,
    `${indent}"notes": ${notes},`,
    `${indent}"expected": ${expected}`,
    "    }",
  ].join("\n");
}

/** The file's text for a ground-truth object. The same input always gives the same text. */
export function formatGroundTruth(groundTruth: GroundTruth): string {
  const cases = groundTruth.cases.length === 0 ? "[]" : `[\n${groundTruth.cases.map(formatCase).join(",\n")}\n  ]`;
  return `{\n  ${pair("schema_version", groundTruth.schema_version)},\n  "cases": ${cases}\n}\n`;
}

/** Writes the file through a temporary file, so a crash cannot leave it half-written. */
export function saveGroundTruth(groundTruth: GroundTruth): void {
  const text = formatGroundTruth(groundTruth);
  parseGroundTruth(text); // never write something that cannot be read back
  const temporary = `${GROUND_TRUTH_PATH}.tmp`;
  writeFileSync(temporary, text);
  renameSync(temporary, GROUND_TRUTH_PATH);
}
