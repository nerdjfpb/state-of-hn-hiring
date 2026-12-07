import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { loadEvalRun } from "../../../scripts/lib/eval-run";
import { loadGroundTruth } from "../../../scripts/lib/ground-truth";
import { scoreRun } from "../../../scripts/lib/score-run";
import { builtCounts, CHECK, dataYears, PROOF, READING, whole } from "./built";

test("the check on the page is the check in the eval files", () => {
  const cases = loadGroundTruth().cases.filter((item) => item.status === "verified");
  const heldOut = cases.filter((item) => item.split === "holdout");
  assert.equal(cases.length, CHECK.labelled);
  assert.equal(heldOut.length, CHECK.heldOut);

  // The held-out posts, scored again from the saved answers of the one run made on them. No model is called.
  const run = loadEvalRun(path.join(process.cwd(), "evals", "runs", "v5", "claude-opus-5-5.low.holdout.json"));
  const withBar = scoreRun(run, heldOut).report.fields.filter((field) => field.passed !== null);
  assert.equal(withBar.length, CHECK.bars);
  assert.equal(withBar.filter((field) => field.passed).length, CHECK.barsMet);
  assert.deepEqual(
    withBar.filter((field) => !field.passed).map((field) => field.field),
    ["company_stack"],
  );
});

test("the counted numbers come from the saved files", () => {
  const counts = builtCounts();
  assert.equal(counts.threads, 24);
  assert.equal(counts.firstMonth, "January 2025");
  // The years in the browser title and on the link preview pictures: the first and the last year of the months.
  assert.equal(dataYears(), `${counts.firstMonth.split(" ")[1]}–${counts.lastMonth.split(" ")[1]}`);
  assert.ok(counts.jobPosts > 7000 && counts.roles > counts.jobPosts, "more roles than job posts");
  assert.ok(counts.queries >= 38);
  assert.equal(whole(15567), "15,567");
  // The cost card splits the comments read into job posts and the rest.
  assert.ok(READING.posts > counts.jobPosts, "some comments are not job posts");
  // The limits of the data: a share of this year's roles, and the open month named in full.
  assert.ok(counts.payShown !== null && counts.payShown > 0 && counts.payShown < 100);
  assert.match(counts.year, /^\d{4}$/);
  if (counts.open) assert.match(counts.open.month, new RegExp(`^[A-Z][a-z]+ ${counts.year}$`));
});

test("the proof the page links to is in the repository", () => {
  for (const file of Object.values(PROOF)) assert.ok(existsSync(path.join(process.cwd(), file)), `${file} is gone: the page links to it`);
});
