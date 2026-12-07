import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { loadEvalRun } from "../../../scripts/lib/eval-run";
import { loadGroundTruth } from "../../../scripts/lib/ground-truth";
import { exampleCounts } from "./built";
import { FIELDS, FOLLOWED, POST, RETURNED } from "./built-example";

/** The fields of the picture, read out of one answer (the model's, or the hand label). */
function shown(answer: { company: { name: string }; funding_stage: string; roles: Record<string, unknown>[] }) {
  const [role] = answer.roles;
  return {
    company: answer.company.name,
    funding_stage: answer.funding_stage,
    title: role.title,
    role_family: role.role_family,
    work_modes: role.work_modes,
    remote_regions: role.remote_regions,
    salary: role.salary,
    stack_required: role.stack_required,
    stack_nice_to_have: role.stack_nice_to_have,
  };
}

test("the fields in the picture are what the model returned, and what the hand label says", () => {
  const run = loadEvalRun(path.join(process.cwd(), "evals", "runs", "v5", "claude-opus-5-5.low.json"));
  const prediction = run.predictions.find((item) => item.id === POST.id);
  assert.ok(prediction, "the post is in the saved run");
  assert.deepEqual(shown(prediction.output as Parameters<typeof shown>[0]), RETURNED);

  const label = loadGroundTruth().cases.find((item) => item.id === POST.id);
  assert.ok(label && label.status === "verified", "the post is labelled by hand");
  assert.equal(label.thread_month, POST.month);
  assert.equal(label.url, POST.url);
  // The picture says the answer matches the label. That holds for every field it shows.
  assert.deepEqual(shown(label.expected as Parameters<typeof shown>[0]), RETURNED);
});

test("the excerpt is in the post word for word, and marks each field once", () => {
  const posts = readFileSync(path.join(process.cwd(), "evals", "posts.md"), "utf8");
  const start = posts.search(new RegExp(`^## \\d+\\. Post ${POST.id}$`, "m"));
  assert.ok(start >= 0, "the post is in evals/posts.md");
  const text = posts.slice(start, posts.indexOf("\n## ", start + 1));

  let from = 0;
  for (const paragraph of POST.excerpt) {
    // A paragraph is cut at each "…". The parts between the cuts are in the post, in this order.
    for (const part of paragraph.map((piece) => piece.text).join("").split("…")) {
      if (!part.trim()) continue;
      const at = text.indexOf(part.trim(), from);
      assert.ok(at >= 0, `not in the post, or out of order: ${part.trim()}`);
      from = at + part.trim().length;
    }
  }
  const marked = POST.excerpt.flat().flatMap((piece) => ("field" in piece && piece.field ? [piece.field] : []));
  assert.deepEqual([...marked].sort(), FIELDS.map((field) => field.id).sort());
  // No person's name or address is shown: the excerpt has no "@".
  assert.ok(!POST.excerpt.flat().some((piece) => piece.text.includes("@")));
});

test("the numbers the post is part of come from the saved files", () => {
  const counts = exampleCounts();
  assert.equal(FOLLOWED, "Go");
  assert.equal(counts.now.year, "2026");
  assert.equal(counts.before.year, "2025");
  assert.ok(counts.threadComments > 100);
  for (const year of [counts.now, counts.before]) assert.ok(year.posts > 0 && year.posts < year.of);
  assert.ok(counts.companyMonths >= 2 && counts.companyMonths <= counts.ofMonths);
});
