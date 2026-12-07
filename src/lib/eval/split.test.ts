/**
 * Tests for the held-out pick.
 *
 *   pnpm test
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { assignSplits, type SplitCandidate } from "./split";

function candidates(): SplitCandidate[] {
  return [
    ...Array.from({ length: 25 }, (_, index) => ({ id: 1000 + index, picked: "random", isJobPost: true })),
    ...Array.from({ length: 20 }, (_, index) => ({ id: 2000 + index, picked: "hard", isJobPost: true })),
    ...Array.from({ length: 5 }, (_, index) => ({ id: 3000 + index, picked: "hard", isJobPost: false })),
  ];
}

const heldOut = (splits: Map<number, string>, from: number) =>
  [...splits].filter(([id, split]) => split === "holdout" && id >= from && id < from + 1000).length;

test("30% of each group is held out, so every group is represented", () => {
  const splits = assignSplits(candidates());
  assert.equal(heldOut(splits, 1000), 8); // 25 random posts
  assert.equal(heldOut(splits, 2000), 6); // 20 chosen job posts
  assert.equal(heldOut(splits, 3000), 2); // 5 non-job comments
});

test("the pick does not depend on the order of the cases", () => {
  const forwards = assignSplits(candidates());
  const backwards = assignSplits(candidates().reverse());
  for (const [id, split] of forwards) assert.equal(backwards.get(id), split, String(id));
});
