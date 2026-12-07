/**
 * The skill gap: pick the technologies you know, see how many roles that
 * stack matches and what to learn next.
 *
 * This page is built once and served as a file, like every other page. It
 * counts the numbers for an example stack here, on the server
 * (lib/dashboard/skill-props.ts), so the page has numbers before any
 * JavaScript runs. Everything a visitor picks after that is counted in their
 * browser (components/sections/skill-state.ts).
 */
import type { Metadata } from "next";
import { SkillGap } from "@/components/sections/skill-gap";
import { previewMeta } from "@/components/site/previews";
import { Frame } from "@/components/tally/frame";
import { skillProps } from "@/lib/dashboard/skill-props";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Skill gap",
  description: "Pick the technologies you know. See how many roles in the Hacker News hiring threads match that stack, and what to learn next to match more.",
  ...previewMeta("skill-gap"),
};

export default function SkillGapPage() {
  return (
    <Frame active="skill-gap">
      <SkillGap {...skillProps()} />
    </Frame>
  );
}
