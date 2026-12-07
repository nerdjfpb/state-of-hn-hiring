/**
 * Checks evals/ground-truth.json: valid JSON, the right shape, and every label
 * allowed by the extraction schema. Run it after each hand edit.
 *
 *   pnpm eval:check
 *   pnpm eval:check --format   rewrite the file in its standard layout
 *
 * Needs no database and no API key.
 */
import { EXTRACTION_SCHEMA_VERSION, postExtractionSchema } from "../src/lib/extraction/schema";
import { formatGroundTruth, formatPath, parseGroundTruth, readGroundTruthText, saveGroundTruth } from "./lib/ground-truth";

function main() {
  const fileText = readGroundTruthText();
  const groundTruth = parseGroundTruth(fileText);
  const problems: string[] = [];

  if (groundTruth.schema_version !== EXTRACTION_SCHEMA_VERSION) {
    problems.push(
      `schema_version is ${groundTruth.schema_version} but the extraction schema is ${EXTRACTION_SCHEMA_VERSION}. ` +
        "Re-check the labels against the new schema, then update schema_version.",
    );
  }

  const seen = new Set<number>();
  let verified = 0;
  let heldOut = 0;
  let roles = 0;

  for (const item of groundTruth.cases) {
    const caseProblems: string[] = [];
    if (seen.has(item.id)) caseProblems.push("this id appears more than once");
    seen.add(item.id);
    if (!item.url.endsWith(`id=${item.id}`)) caseProblems.push("url does not point at this id");
    if (item.tags[0] !== "random" && item.tags[0] !== "hard") {
      caseProblems.push('the first tag must be "random" or "hard"');
    }

    const result = postExtractionSchema.safeParse(item.expected);
    if (result.success) {
      roles += result.data.roles.length;
    } else {
      for (const issue of result.error.issues) {
        caseProblems.push(`expected.${formatPath(issue.path) || "(root)"}: ${issue.message}`);
      }
    }

    if (item.status === "verified") verified++;
    if (item.split === "holdout") heldOut++;
    const summary = result.success ? `${result.data.roles.length} role(s)` : "invalid labels";
    console.log(
      `${caseProblems.length === 0 ? "ok  " : "FAIL"}  ${String(item.id).padEnd(9)}  ${item.status.padEnd(8)}  ` +
        `${item.tags[0].padEnd(6)}  ${item.split.padEnd(7)}  ${summary}`,
    );
    for (const problem of caseProblems) {
      console.log(`        ${problem}`);
      problems.push(`${item.id}: ${problem}`);
    }
  }

  const total = groundTruth.cases.length;
  console.log(`\n${total} cases, ${roles} roles: ${verified} verified, ${total - verified} still draft.`);
  console.log(
    heldOut === 0
      ? "No held-out cases yet. Run pnpm eval:split --assign when labelling is finished."
      : `Split: ${total - heldOut} to tune on, ${heldOut} held out.`,
  );
  if (problems.length > 0) {
    console.log(`${problems.length} problem(s) to fix.`);
    process.exit(1);
  }
  console.log("All labels are valid against the extraction schema.");

  if (formatGroundTruth(groundTruth) !== fileText) {
    if (process.argv.includes("--format")) {
      saveGroundTruth(groundTruth);
      console.log("Rewrote evals/ground-truth.json in its standard layout. No label changed.");
    } else {
      console.log("Note: the file is not in its standard layout. Run pnpm eval:check --format to tidy it.");
    }
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
