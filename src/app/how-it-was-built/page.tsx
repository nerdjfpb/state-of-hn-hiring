/**
 * How it was built: one real job post followed from a comment on Hacker News
 * to a bar in a chart (an isometric scene that plays), three numbers (what was
 * read, how it was checked, what it cost) and the stack.
 *
 * This page takes the place of the planned methodology page (decided
 * 2026-12-07): it shows the build at a glance, and the detail of each step is
 * in the README of the repository.
 *
 * It is built once and served as a file, like every other page. Its numbers
 * are worked out here, on the server (lib/dashboard/built.ts).
 */
import type { Metadata } from "next";
import { Built } from "@/components/sections/built";
import { previewMeta } from "@/components/site/previews";
import { Frame } from "@/components/tally/frame";
import { builtCounts, exampleCounts } from "@/lib/dashboard/built";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "How it was built",
  description: "How the Hacker News hiring threads become charts: one real job post followed through seven steps, the score of the check on hand-labelled posts, what the reading cost, and the stack.",
  ...previewMeta("how-it-was-built"),
};

export default function HowItWasBuiltPage() {
  return (
    <Frame active="how-it-was-built">
      <Built counts={builtCounts()} example={exampleCounts()} />
    </Frame>
  );
}
