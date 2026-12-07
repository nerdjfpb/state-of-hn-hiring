/**
 * Picks which eval cases are held out.
 *
 * The pick is a rule, not a choice: within each group, cases are ordered by a
 * hash of their id and the first 30% are held out. The same cases always give
 * the same split, and nobody decides case by case which ones are "test".
 *
 * Groups keep the held-out part looking like the whole set: random posts,
 * chosen ("hard") job posts, and non-job comments are split separately, so the
 * held-out part cannot end up with, say, no non-job comment at all.
 */
import { createHash } from "node:crypto";
import type { EvalSplit } from "./ground-truth";

export const HOLDOUT_FRACTION = 0.3;
/** Changing this text reshuffles the split. Leave it alone once a held-out score has been reported. */
export const HOLDOUT_SALT = "holdout-v1";

export interface SplitCandidate {
  id: number;
  /** "random" or "hard": how the post was picked. */
  picked: string;
  isJobPost: boolean;
}

export function splitGroup(candidate: SplitCandidate): string {
  if (!candidate.isJobPost) return "non-job";
  return candidate.picked === "random" ? "random" : "chosen";
}

const order = (id: number) => createHash("sha256").update(`${HOLDOUT_SALT}:${id}`).digest("hex");

export function assignSplits(candidates: SplitCandidate[]): Map<number, EvalSplit> {
  const groups = new Map<string, SplitCandidate[]>();
  for (const candidate of candidates) {
    const group = splitGroup(candidate);
    groups.set(group, [...(groups.get(group) ?? []), candidate]);
  }

  const result = new Map<number, EvalSplit>();
  for (const members of groups.values()) {
    const ordered = [...members].sort((a, b) => order(a.id).localeCompare(order(b.id)));
    const heldOut = Math.round(ordered.length * HOLDOUT_FRACTION);
    ordered.forEach((member, index) => result.set(member.id, index < heldOut ? "holdout" : "tune"));
  }
  return result;
}
