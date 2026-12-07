/**
 * Puts several run files side by side.
 *
 *   pnpm eval:compare                   every run file of the current prompt version
 *   pnpm eval:compare evals/runs/v1     every run file in a folder (a held-out run in it is left out:
 *                                       it covers other posts; pass its file on its own to see it)
 *   pnpm eval:compare a.json b.json     chosen run files (from two prompt versions: shows what a prompt change did)
 *
 * Prints four tables. The first two have one row per run and are the ones to
 * read: the summary (quality, speed, cost) and the fields that have a pass bar.
 * The last two have one column per run and hold every number. For a folder, the
 * same tables are written to <folder>/comparison.md. Needs no database and no API key.
 */
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EXTRACTION_PROMPT_VERSION } from "../src/lib/extraction/prompt";
import { loadEvalRun, type EvalRun } from "./lib/eval-run";
import { EFFORT_LEVELS } from "./lib/extract";
import { loadGroundTruth } from "./lib/ground-truth";
import { BATCH_DISCOUNT, PRICES, usageCostUsd } from "./lib/prices";
import { scoreRun, type RunScore } from "./lib/score-run";

/** Posts in raw_posts on 2026-12-05: the size of the one-off backfill. */
const BACKFILL_POSTS = 7323;

interface RunStats {
  /** Requests that reported token usage. */
  count: number;
  priced: boolean;
  inputEach: number;
  outputEach: number;
  thinkingEach: number;
  cost: number;
  costEach: number;
  medianSeconds: number | null;
  /** Posts with a usable output and no wrong value. */
  postsFullyRight: number;
}

interface Column {
  name: string;
  run: EvalRun;
  score: RunScore;
  stats: RunStats;
}

const percent = (value: number | null) => (value === null ? "–" : `${(value * 100).toFixed(1)}%`);
const usd = (value: number) => `$${value.toFixed(value < 1 ? 3 : 2)}`;
const whole = (value: number) => Math.round(value).toLocaleString("en-US");

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function markdownTable(header: string[], rows: string[][]): string[] {
  const widths = header.map((title, index) => Math.max(title.length, ...rows.map((cells) => cells[index].length)));
  const line = (cells: string[]) =>
    `| ${cells.map((cell, index) => (index === 0 ? cell.padEnd(widths[index]) : cell.padStart(widths[index]))).join(" | ")} |`;
  const rule = `|${widths.map((width, index) => (index === 0 ? `${"-".repeat(width + 1)}-` : `-${"-".repeat(width)}:`)).join("|")}|`;
  return [line(header), rule, ...rows.map(line)];
}

function findRunFiles(targets: string[]): { files: string[]; folder: string | null } {
  if (targets.length === 0) targets = [path.join("evals", "runs", EXTRACTION_PROMPT_VERSION)];
  if (targets.length === 1 && existsSync(targets[0]) && statSync(targets[0]).isDirectory()) {
    const folder = targets[0];
    const files = readdirSync(folder)
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => path.join(folder, name));
    return { files, folder };
  }
  return { files: targets, folder: null };
}

function runStats(run: EvalRun, score: RunScore, caseIds: number[]): RunStats {
  const usages = run.predictions.flatMap((prediction) => prediction.usage ?? []);
  const count = usages.length;
  const total = (pick: (usage: (typeof usages)[number]) => number) => usages.reduce((sum, usage) => sum + pick(usage), 0);
  const each = (value: number) => (count === 0 ? 0 : value / count);
  const cost = usages.reduce((sum, usage) => sum + (usageCostUsd(run.model, usage) ?? 0), 0);
  // A post counts as fully right when it has a usable output and the scorer found nothing wrong in it.
  const withProblem = new Set<number>(score.report.mismatches.map((mismatch) => mismatch.id));
  for (const problem of score.outputProblems) withProblem.add(Number(problem.split(":")[0]));
  return {
    count,
    priced: PRICES[run.model] !== undefined && count > 0,
    inputEach: each(total((usage) => usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens)),
    outputEach: each(total((usage) => usage.output_tokens)),
    thinkingEach: each(total((usage) => usage.thinking_tokens)),
    cost,
    costEach: each(cost),
    medianSeconds: median(run.predictions.flatMap((prediction) => prediction.latency_ms ?? [])),
    postsFullyRight: caseIds.filter((id) => !withProblem.has(id)).length,
  };
}

function main() {
  const { files, folder } = findRunFiles(process.argv.slice(2));
  if (files.length === 0) throw new Error("No run files found. Make one with pnpm eval:run --model <name>.");

  const groundTruth = loadGroundTruth();
  const loaded = files.map((file) => ({ file, run: loadEvalRun(file) }));
  // A folder holds the tuning runs of one prompt version. Its held-out run covers other posts, so it is not put beside them.
  const leftOut = folder ? loaded.filter(({ run }) => run.split === "holdout") : [];
  const compared = loaded.filter((item) => !leftOut.includes(item));
  if (compared.length === 0) throw new Error("Only held-out runs found. Pass a held-out run file on its own to see it.");
  const columns: Column[] = compared.map(({ file, run }) => {
    const split = run.split ?? "tune";
    const ran = new Set(run.predictions.map((prediction) => prediction.id));
    // Scored on the posts the run covers, so a run cut short with --limit is not marked down for the rest.
    const cases = groundTruth.cases.filter((item) => item.split === split && item.status === "verified" && ran.has(item.id));
    if (cases.length === 0) throw new Error(`${file} has no prediction for a verified ${split} case.`);
    const score = scoreRun(run, cases);
    const stats = runStats(run, score, cases.map((item) => item.id));
    return { name: path.basename(file, ".json").replace(/^claude-/, ""), run, score, stats };
  });

  const splits = new Set(columns.map((column) => column.run.split ?? "tune"));
  const caseCounts = new Set(columns.map((column) => column.score.report.cases));
  const prompts = new Set(columns.map((column) => column.run.prompt_version));
  // Runs from more than one prompt version: say which in the column name, or two columns read the same.
  if (prompts.size > 1) for (const column of columns) column.name = `${column.name} ${column.run.prompt_version}`;
  // Cheapest model first, then least thinking first, then oldest prompt first.
  const price = (column: Column) => PRICES[column.run.model]?.input ?? Number.POSITIVE_INFINITY;
  const effortRank = (column: Column) => EFFORT_LEVELS.findIndex((level) => level === column.run.effort);
  columns.sort(
    (a, b) => price(a) - price(b) || effortRank(a) - effortRank(b) || a.name.localeCompare(b.name, "en", { numeric: true }),
  );

  const names = columns.map((column) => column.name);
  const barsMet = (column: Column) => {
    const withBar = column.score.report.fields.filter((field) => field.passed !== null);
    return `${withBar.filter((field) => field.passed).length} of ${withBar.length}`;
  };
  const usable = (column: Column) => `${column.score.report.cases - column.score.report.invalidOutputs}/${column.score.report.cases}`;
  const backfill = (column: Column) => column.stats.costEach * BACKFILL_POSTS * BATCH_DISCOUNT;
  const seconds = (column: Column) => (column.stats.medianSeconds === null ? "–" : (column.stats.medianSeconds / 1000).toFixed(1));
  const money = (column: Column, value: number) => (column.stats.priced ? usd(value) : "–");
  const tokens = (column: Column, value: number) => (column.stats.count === 0 ? "–" : whole(value));
  const backfillTitle = `Backfill, ${whole(BACKFILL_POSTS)} posts, batch`;

  // One row per run: the table to read first.
  const summaryByRun = columns.map((column) => [
    column.name,
    usable(column),
    barsMet(column),
    String(column.score.report.mismatches.length),
    `${column.stats.postsFullyRight} of ${column.score.report.cases}`,
    tokens(column, column.stats.thinkingEach),
    seconds(column),
    money(column, column.stats.cost),
    money(column, backfill(column)),
  ]);

  const barFields = columns[0].score.report.fields.map((field, index) => ({ field, index })).filter(({ field }) => field.bar !== null);
  const barsByRun = columns.map((column) => [
    column.name,
    ...barFields.map(({ index }) => {
      const result = column.score.report.fields[index];
      return `${percent(result.score)}${result.passed === false ? " !" : ""}`;
    }),
  ]);
  const barHeader = barFields.map(({ field }) => `${field.field.replace(/^roles\./, "")} (${Math.round((field.bar as number) * 100)}%)`);

  // One column per run: every number.
  const sizeByField: string[][] = [
    ["Posts run", ...columns.map((column) => String(column.score.report.cases))],
    ["Usable outputs", ...columns.map(usable)],
    ["Fields at or above the bar", ...columns.map(barsMet)],
    ["Wrong values", ...columns.map((column) => String(column.score.report.mismatches.length))],
    ["Posts with nothing wrong", ...columns.map((column) => String(column.stats.postsFullyRight))],
    ["Input tokens a post", ...columns.map((column) => tokens(column, column.stats.inputEach))],
    ["Output tokens a post", ...columns.map((column) => tokens(column, column.stats.outputEach))],
    ["of which thinking", ...columns.map((column) => tokens(column, column.stats.thinkingEach))],
    ["Cost of this run", ...columns.map((column) => money(column, column.stats.cost))],
    ["Cost per 1,000 posts", ...columns.map((column) => money(column, column.stats.costEach * 1000))],
    [backfillTitle, ...columns.map((column) => money(column, backfill(column)))],
    ["Seconds a post (median)", ...columns.map(seconds)],
  ];

  const scoreByField = columns[0].score.report.fields.map((field, index) => [
    field.field,
    field.primary,
    field.bar === null ? "–" : `${Math.round(field.bar * 100)}%`,
    ...columns.map((column) => {
      const result = column.score.report.fields[index];
      return `${percent(result.score)}${result.passed === false ? " !" : ""}`;
    }),
  ]);

  const totalCost = columns.reduce((sum, column) => sum + column.stats.cost, 0);
  const lines: string[] = [
    `# Model comparison, prompt ${[...prompts].join(" / ")}`,
    "",
    `Made by \`pnpm eval:compare\` on ${new Date().toISOString().slice(0, 10)}. ` +
      `${[...splits].map((split) => (split === "holdout" ? "Held-out" : "Tuning")).join(" and ")} posts. ` +
      `Same prompt and same posts for every run. A run is named after its model and its effort setting (how much the model thinks before it answers).`,
    "",
    "## Summary: one row per run",
    "",
    ...markdownTable(
      ["Run", "Usable", "Bars met", "Wrong values", "Posts fully right", "Thinking tokens a post", "Seconds a post", "Cost of run", backfillTitle],
      summaryByRun,
    ),
    "",
    `"Wrong values" counts every field value that differs from the label. "Posts fully right" are posts with no wrong value at all. ` +
      `Costs are API list prices for the tokens each run used; the backfill column takes the batch discount (half price) and no caching. ` +
      `These runs cost ${usd(totalCost)} together.`,
    "",
    "## Fields with a pass bar: one row per run",
    "",
    ...markdownTable(["Run", ...barHeader], barsByRun),
    "",
    "The bar is in brackets. `!` marks a score below its bar. Role fields are scored on paired roles only; missed and extra roles are in the `roles` column.",
    "",
    "## Every number: cost and size",
    "",
    ...markdownTable(["", ...names], sizeByField),
    "",
    "## Every number: score per field",
    "",
    ...markdownTable(["Field", "Scored on", "Bar", ...names], scoreByField),
  ];
  if (caseCounts.size > 1 || splits.size > 1) {
    lines.push("", "**Warning:** these runs do not cover the same posts, so they are not a like-for-like comparison.");
  } else if (prompts.size > 1) {
    lines.push("", "The runs come from different prompt versions: compare two runs of the same model to see what a prompt change did.");
  }
  if (leftOut.length > 0) {
    lines.push("", `Left out, because a held-out run covers other posts: ${leftOut.map(({ file }) => `\`${path.basename(file)}\``).join(", ")}.`);
  }
  const older = columns.filter((column) => column.score.notMeasured.length > 0);
  if (older.length > 0) {
    const fields = [...new Set(older.flatMap((column) => column.score.notMeasured))];
    lines.push(
      "",
      `\`–\` on ${fields.map((name) => `\`${name}\``).join(", ")} for ${older.map((column) => column.name).join(", ")}: ` +
        "the field was added to the schema after those runs were made, so they were never asked for it.",
    );
  }
  const problems = columns.flatMap((column) => column.score.outputProblems.map((problem) => `- ${column.name}: ${problem}`));
  if (problems.length > 0) lines.push("", "## Outputs that could not be used", "", ...problems);

  console.log(lines.join("\n"));
  if (folder) {
    const outputPath = path.join(folder, "comparison.md");
    writeFileSync(outputPath, `${lines.join("\n")}\n`);
    console.log(`\nWrote ${outputPath}`);
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
