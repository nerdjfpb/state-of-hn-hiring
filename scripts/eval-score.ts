/**
 * Scores one model run against the verified labels in evals/ground-truth.json.
 *
 *   pnpm eval:score <run-file.json>
 *   pnpm eval:score <run-file.json> --details        list every mismatch
 *   pnpm eval:score <run-file.json> --strict         fail on a missed bar even with few cases
 *   pnpm eval:score <run-file.json> --include-drafts also score cases not yet verified
 *
 * The scoring rules are in evals/SCORING.md. Needs no database and no API key.
 */
import { EXTRACTION_SCHEMA_VERSION } from "../src/lib/extraction/schema";
import { ENFORCE_BARS_FROM_CASES, type FieldResult } from "../src/lib/eval/scoring";
import { loadEvalRun } from "./lib/eval-run";
import { loadGroundTruth } from "./lib/ground-truth";
import { scoreRun } from "./lib/score-run";

function percent(value: number | null): string {
  return value === null ? "–" : `${(value * 100).toFixed(1)}%`;
}

function row(cells: string[], widths: number[]): string {
  return cells.map((cell, index) => (index === 0 ? cell.padEnd(widths[index]) : cell.padStart(widths[index]))).join("  ");
}

function printTable(fields: FieldResult[]) {
  const header = ["Field", "Scored on", "Score", "Bar", "Result", "Accuracy", "Precision", "Recall", "F1", "Compared", "Labelled"];
  const rows = fields.map((field) => [
    field.field,
    field.primary,
    percent(field.score),
    field.bar === null ? "–" : `${Math.round(field.bar * 100)}%`,
    field.passed === null ? "–" : field.passed ? "pass" : "BELOW",
    percent(field.accuracy),
    percent(field.precision),
    percent(field.recall),
    percent(field.f1),
    String(field.compared),
    String(field.labelled),
  ]);
  const widths = header.map((title, index) => Math.max(title.length, ...rows.map((cells) => cells[index].length)));
  console.log(row(header, widths));
  console.log(widths.map((width) => "-".repeat(width)).join("  "));
  for (const cells of rows) console.log(row(cells, widths));
}

function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((arg) => arg.startsWith("--")));
  const [runPath] = args.filter((arg) => !arg.startsWith("--"));
  if (!runPath) {
    console.error("Usage: pnpm eval:score <run-file.json> [--holdout | --all] [--details] [--strict] [--include-drafts]");
    process.exit(1);
  }

  const groundTruth = loadGroundTruth();
  const run = loadEvalRun(runPath);
  // The tuning cases by default. The held-out cases are scored only on request, at the end.
  const split = flags.has("--all") ? "all" : flags.has("--holdout") ? "holdout" : "tune";
  const inSplit = groundTruth.cases.filter((item) => split === "all" || item.split === split);
  const cases = inSplit.filter((item) => flags.has("--include-drafts") || item.status === "verified");
  const skippedDrafts = inSplit.length - cases.length;
  if (cases.length === 0) throw new Error("No verified cases to score. Verify some labels first, or pass --include-drafts.");

  const { report, outputProblems, unknownIds, notMeasured } = scoreRun(run, cases);
  const strict = flags.has("--strict");

  console.log(`Run:     ${runPath}`);
  console.log(
    `Split:   ${split === "all" ? "all cases" : split === "holdout" ? "held-out cases only" : "tuning cases (use --holdout or --all for the rest)"}`,
  );
  console.log(
    `Model:   ${run.model}${run.effort ? `   effort ${run.effort}` : ""}   prompt ${run.prompt_version}   schema ${run.schema_version}   ${run.created_at}`,
  );
  console.log(
    `Cases:   ${report.cases}${skippedDrafts > 0 ? ` (${skippedDrafts} draft skipped)` : ""}   ` +
      `usable outputs ${report.cases - report.invalidOutputs}/${report.cases}`,
  );
  console.log(`Roles:   ${report.roles.labelled} labelled, ${report.roles.predicted} predicted, ${report.roles.paired} paired\n`);
  if (run.schema_version !== EXTRACTION_SCHEMA_VERSION) {
    console.log(`Warning: the run used schema ${run.schema_version}; the labels use ${EXTRACTION_SCHEMA_VERSION}.\n`);
  }

  printTable(report.fields);
  if (notMeasured.length > 0) {
    console.log(`\nNot measured: ${notMeasured.join(", ")}. The field was added to the schema after this run was made.`);
  }

  console.log("\nAccuracy counts empty = empty as a match. Precision, recall and F1 count non-empty values only.");
  console.log("For is_job_post, precision, recall and F1 describe how well non-job comments are caught.");
  console.log("Role fields are scored on paired roles only; missed and extra roles are scored in the `roles` row.");

  if (outputProblems.length > 0) {
    console.log(`\nOutputs that could not be used (${outputProblems.length}):`);
    for (const problem of outputProblems) console.log(`  ${problem}`);
  }
  if (unknownIds.length > 0) {
    console.log(`\nIgnored ${unknownIds.length} prediction(s) with no scored case: ${unknownIds.join(", ")}`);
  }

  if (flags.has("--details")) {
    console.log(`\nMismatches (${report.mismatches.length}):`);
    for (const mismatch of report.mismatches) {
      console.log(`  ${mismatch.id}  ${mismatch.path}`);
      console.log(`      label: ${JSON.stringify(mismatch.expected)}`);
      console.log(`      model: ${mismatch.actual === undefined ? "(no usable output)" : JSON.stringify(mismatch.actual)}`);
    }
  } else if (report.mismatches.length > 0) {
    console.log(`\n${report.mismatches.length} mismatch(es). Add --details to list them.`);
  }

  if (report.failedBars.length === 0) {
    console.log("\nEvery pass bar is met.");
    return;
  }
  console.log(`\nBelow the bar: ${report.failedBars.join(", ")}`);
  if (report.barsEnforced || strict) process.exit(1);
  console.log(
    `With ${report.cases} cases the bars are a guide only: one wrong answer moves a score by several points. ` +
      `They are enforced from ${ENFORCE_BARS_FROM_CASES} cases, or with --strict.`,
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
