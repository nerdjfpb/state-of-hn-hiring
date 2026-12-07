/**
 * Scores a field check: a few extra posts labelled on one or two fields only.
 *
 *   pnpm eval:run --model opus --field-check ai-tools   make a run first (spends API credit)
 *   pnpm eval:field ai-tools                            score every run of that check, current prompt version
 *   pnpm eval:field ai-tools --details                  also list each post a model got wrong
 *
 * The check "ai-tools" measures two things the eval posts hold too few examples of:
 * ai_tool_use, and the AI building blocks (RAG, MCP, AI Agents, Evals) in the stack lists.
 * Writes <folder>/<name>.report.md. Needs no database and no API key.
 */
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EXTRACTION_PROMPT_VERSION } from "../src/lib/extraction/prompt";
import { postExtractionSchema, type PostExtraction } from "../src/lib/extraction/schema";
import { canonicalTechnology } from "../src/lib/normalize/technology";
import { loadEvalRun } from "./lib/eval-run";
import { EFFORT_LEVELS } from "./lib/extract";
import { AI_BLOCKS, loadFieldCheck } from "./lib/field-check";
import { PRICES, usageCostUsd } from "./lib/prices";

const BLOCK_NAMES = new Set<string>(AI_BLOCKS);
const usd = (value: number) => `$${value.toFixed(value < 1 ? 3 : 2)}`;

/** The AI building blocks a model put in any stack list of the post. */
function blocksIn(output: PostExtraction): string[] {
  const names = [
    ...output.company_stack,
    ...output.roles.flatMap((role) => [...role.stack_required, ...role.stack_nice_to_have]),
  ].map(canonicalTechnology);
  return [...new Set(names.filter((name) => BLOCK_NAMES.has(name)))].sort();
}

function markdownTable(header: string[], rows: string[][]): string[] {
  const widths = header.map((title, index) => Math.max(title.length, ...rows.map((cells) => cells[index].length)));
  const line = (cells: string[]) => `| ${cells.map((cell, index) => cell.padEnd(widths[index])).join(" | ")} |`;
  return [line(header), `|${widths.map((width) => "-".repeat(width + 2)).join("|")}|`, ...rows.map(line)];
}

function main() {
  const args = process.argv.slice(2);
  const details = args.includes("--details");
  const name = args.find((arg) => !arg.startsWith("--"));
  if (!name) throw new Error("Pass the name of a field check, for example: pnpm eval:field ai-tools");
  const check = loadFieldCheck(name);

  const folder = path.join("evals", "runs", EXTRACTION_PROMPT_VERSION, "field-checks");
  const files = existsSync(folder)
    ? readdirSync(folder).filter((file) => file.startsWith(`${name}.`) && file.endsWith(".json")).sort()
    : [];
  if (files.length === 0) throw new Error(`No run of "${name}" in ${folder}. Make one with pnpm eval:run --model <name> --field-check ${name}.`);

  const runs = files.map((file) => ({ file, run: loadEvalRun(path.join(folder, file)) }));
  const price = (model: string) => PRICES[model]?.input ?? Number.POSITIVE_INFINITY;
  const effortRank = (effort: string | undefined) => EFFORT_LEVELS.findIndex((level) => level === effort);
  runs.sort((a, b) => price(a.run.model) - price(b.run.model) || effortRank(a.run.effort) - effortRank(b.run.effort));

  const labels = ["required", "mentioned", "not_stated"] as const;
  const summary: string[][] = [];
  const wrong: string[] = [];
  for (const { run } of runs) {
    const runName = `${run.model.replace(/^claude-/, "")} ${run.effort ?? ""}`.trim();
    const byId = new Map(run.predictions.map((prediction) => [prediction.id, prediction]));
    const right: Record<string, number> = { required: 0, mentioned: 0, not_stated: 0 };
    const total: Record<string, number> = { required: 0, mentioned: 0, not_stated: 0 };
    let unusable = 0;
    let blocksShared = 0;
    let blocksGiven = 0;
    let blocksLabelled = 0;
    let cost = 0;
    for (const item of check.cases) {
      total[item.ai_tool_use]++;
      blocksLabelled += item.ai_blocks.length;
      const prediction = byId.get(item.id);
      if (prediction?.usage) cost += usageCostUsd(run.model, prediction.usage) ?? 0;
      const parsed = postExtractionSchema.safeParse(prediction?.output);
      if (!parsed.success) {
        unusable++;
        wrong.push(`- ${runName}, post ${item.id}: no usable output`);
        continue;
      }
      if (parsed.data.ai_tool_use === item.ai_tool_use) right[item.ai_tool_use]++;
      else wrong.push(`- ${runName}, post ${item.id}: ai_tool_use is \`${item.ai_tool_use}\`, the model said \`${parsed.data.ai_tool_use}\`. ${item.evidence}`);
      const given = blocksIn(parsed.data);
      const shared = given.filter((block) => (item.ai_blocks as string[]).includes(block));
      blocksShared += shared.length;
      blocksGiven += given.length;
      if (shared.length !== given.length || shared.length !== item.ai_blocks.length) {
        wrong.push(`- ${runName}, post ${item.id}: building blocks are [${item.ai_blocks.join(", ")}], the model gave [${given.join(", ")}]`);
      }
    }
    const allRight = labels.reduce((sum, label) => sum + right[label], 0);
    summary.push([
      runName,
      `${allRight} of ${check.cases.length}`,
      ...labels.map((label) => `${right[label]} of ${total[label]}`),
      `${blocksShared} of ${blocksLabelled}`,
      String(blocksGiven - blocksShared),
      String(unusable),
      PRICES[run.model] ? usd(cost) : "–",
    ]);
  }

  const lines = [
    `# Field check "${name}", prompt ${EXTRACTION_PROMPT_VERSION}`,
    "",
    `Made by \`pnpm eval:field ${name}\` on ${new Date().toISOString().slice(0, 10)}. ${check.cases.length} posts that are not in the eval set.`,
    "",
    check.about,
    "",
    ...markdownTable(
      ["Run", "ai_tool_use right", "required", "mentioned", "not_stated", "Building blocks found", "Building blocks invented", "Unusable", "Cost of run"],
      summary,
    ),
    "",
    '"Building blocks found" counts the labelled blocks the model listed. "Invented" counts blocks it listed that the label does not have.',
  ];
  if (wrong.length > 0) lines.push("", "## What was wrong", "", ...wrong);

  console.log((details ? lines : lines.slice(0, lines.indexOf("## What was wrong") === -1 ? lines.length : lines.indexOf("## What was wrong") - 1)).join("\n"));
  const reportPath = path.join(folder, `${name}.report.md`);
  writeFileSync(reportPath, `${lines.join("\n")}\n`);
  console.log(`\nWrote ${reportPath}${details || wrong.length === 0 ? "" : " (with the list of what was wrong; or pass --details)"}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
