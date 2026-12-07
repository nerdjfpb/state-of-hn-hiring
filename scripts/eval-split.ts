/**
 * Shows, or sets, which eval cases are held out.
 *
 *   pnpm eval:split            show the current split
 *   pnpm eval:split --assign   set it (only when no case is held out yet)
 *   pnpm eval:split --assign --force   set it again, replacing the current split
 *
 * Assign once, when labelling is finished and before the first model run.
 * Re-assigning after held-out scores have been seen defeats the purpose.
 */
import { postExtractionSchema } from "../src/lib/extraction/schema";
import { assignSplits, HOLDOUT_FRACTION, splitGroup, type SplitCandidate } from "../src/lib/eval/split";
import { loadGroundTruth, saveGroundTruth } from "./lib/ground-truth";

function main() {
  const flags = new Set(process.argv.slice(2));
  const groundTruth = loadGroundTruth();

  const candidates: SplitCandidate[] = groundTruth.cases.map((item) => {
    const expected = postExtractionSchema.safeParse(item.expected);
    if (!expected.success) throw new Error(`The label for ${item.id} is not valid. Run pnpm eval:check and fix it first.`);
    return { id: item.id, picked: item.tags[0], isJobPost: expected.data.is_job_post };
  });

  if (flags.has("--assign")) {
    const drafts = groundTruth.cases.filter((item) => item.status !== "verified").length;
    if (drafts > 0) throw new Error(`${drafts} case(s) are still draft. Verify every label before setting the split.`);
    const alreadyHeldOut = groundTruth.cases.filter((item) => item.split === "holdout").length;
    if (alreadyHeldOut > 0 && !flags.has("--force")) {
      throw new Error(`${alreadyHeldOut} case(s) are already held out. Pass --force to replace the split.`);
    }
    const splits = assignSplits(candidates);
    for (const item of groundTruth.cases) item.split = splits.get(item.id) ?? "tune";
    saveGroundTruth(groundTruth);
    console.log(`Split set: ${Math.round(HOLDOUT_FRACTION * 100)}% of each group held out.\n`);
  }

  const groups = new Map<string, { tune: number; holdout: number }>();
  groundTruth.cases.forEach((item, index) => {
    const group = splitGroup(candidates[index]);
    const counts = groups.get(group) ?? { tune: 0, holdout: 0 };
    counts[item.split]++;
    groups.set(group, counts);
  });

  console.log("Group      Tune  Held out");
  let tune = 0;
  let holdout = 0;
  for (const [group, counts] of groups) {
    console.log(`${group.padEnd(9)}  ${String(counts.tune).padStart(4)}  ${String(counts.holdout).padStart(8)}`);
    tune += counts.tune;
    holdout += counts.holdout;
  }
  console.log(`${"total".padEnd(9)}  ${String(tune).padStart(4)}  ${String(holdout).padStart(8)}`);
  if (holdout === 0) console.log("\nNo case is held out yet. Run pnpm eval:split --assign when labelling is finished.");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
