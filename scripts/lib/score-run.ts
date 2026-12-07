import { postExtractionSchema, type PostExtraction } from "../../src/lib/extraction/schema";
import { scorePredictions, type FieldResult, type ScoredItem, type ScoreReport } from "../../src/lib/eval/scoring";
import type { EvalRun } from "./eval-run";
import { formatPath, type GroundTruthCase } from "./ground-truth";

export interface RunScore {
  report: ScoreReport;
  /** Cases with no output, or an output the schema rejects, with the reason. */
  outputProblems: string[];
  /** Predictions in the run file that match none of the scored cases. */
  unknownIds: number[];
  /** Fields the run could not answer because they were added to the schema after it was made. Their score is empty. */
  notMeasured: string[];
}

/**
 * Post-level fields added after the first runs. A run made with an older schema
 * was never asked for them, so it gets the empty value (to stay readable) and
 * no score on that field, instead of having every output rejected.
 */
const ADDED_FIELDS = [{ field: "ai_tool_use", since: "0.4.0", emptyValue: "not_stated" }] as const;

/** True when schema version `a` is older than `b` ("0.3.0" before "0.4.0"). */
export function versionBefore(a: string, b: string): boolean {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference < 0;
  }
  return false;
}

function notMeasuredResult(result: FieldResult): FieldResult {
  return {
    ...result,
    score: null,
    passed: null,
    accuracy: null,
    precision: null,
    recall: null,
    f1: null,
    compared: 0,
    labelled: 0,
    tp: 0,
    fp: 0,
    fn: 0,
  };
}

/** Scores one run file against the given cases. Used by eval:score and eval:compare. */
export function scoreRun(run: EvalRun, cases: GroundTruthCase[]): RunScore {
  const predictions = new Map(run.predictions.map((prediction) => [prediction.id, prediction]));
  const caseIds = new Set(cases.map((item) => item.id));
  const unknownIds = run.predictions.filter((prediction) => !caseIds.has(prediction.id)).map((prediction) => prediction.id);
  const missingFields = ADDED_FIELDS.filter((added) => versionBefore(run.schema_version, added.since));

  const items: ScoredItem[] = [];
  const outputProblems: string[] = [];
  for (const item of cases) {
    const expected = postExtractionSchema.safeParse(item.expected);
    if (!expected.success) throw new Error(`The label for ${item.id} is not valid. Run pnpm eval:check and fix it first.`);

    const prediction = predictions.get(item.id);
    let actual: PostExtraction | null = null;
    if (!prediction) {
      outputProblems.push(`${item.id}: no prediction in the run file`);
    } else if (prediction.output === null || prediction.output === undefined) {
      outputProblems.push(`${item.id}: no output${prediction.error ? ` (${prediction.error})` : ""}`);
    } else {
      let output = prediction.output;
      if (missingFields.length > 0 && typeof output === "object" && !Array.isArray(output)) {
        const filled: Record<string, unknown> = { ...(output as Record<string, unknown>) };
        for (const added of missingFields) if (!(added.field in filled)) filled[added.field] = added.emptyValue;
        output = filled;
      }
      const parsed = postExtractionSchema.safeParse(output);
      if (parsed.success) {
        actual = parsed.data;
      } else {
        const issues = parsed.error.issues.map((issue) => `${formatPath(issue.path) || "(root)"}: ${issue.message}`);
        outputProblems.push(`${item.id}: output rejected by the schema (${issues.join("; ")})`);
      }
    }
    items.push({ id: item.id, expected: expected.data, actual });
  }

  const report = scorePredictions(items);
  const notMeasured: string[] = missingFields.map((added) => added.field);
  if (notMeasured.length > 0) {
    // The filled-in value is not the model's answer: take the field out of the scores and the list of wrong values.
    report.fields = report.fields.map((result) => (notMeasured.includes(result.field) ? notMeasuredResult(result) : result));
    report.mismatches = report.mismatches.filter((mismatch) => !notMeasured.includes(mismatch.path));
    report.failedBars = report.failedBars.filter((field) => !notMeasured.includes(field));
  }

  return { report, outputProblems, unknownIds, notMeasured };
}
