"use client";

/**
 * The skill gap page. Its one job: help a developer find what to learn next
 * to match more roles.
 *
 * The page is the user's own design, picked on 2026-12-07 over two others:
 * the stack as a manifest file, a diff of what one more technology would
 * change, and the installs worth making. All of that is skill-manifest.tsx.
 * Under it, the rules of the count in small print.
 *
 * Only the headline follows the chart pages (the same PageHead). The rest
 * breaks their layout on purpose: no toolbar, no grid of charts.
 *
 * The state and the counting are in skill-state.ts. This file and the parts
 * it draws must not import lib/dashboard/years.ts or lib/metrics/files.ts:
 * they carry every saved metric file, and would send megabytes to the browser.
 */
import { CardHead, Sheet } from "@/components/tally/surface";
import { percent, things } from "./skill-format";
import { SkillManifest } from "./skill-manifest";
import { useSkillGap, type SkillProps } from "./skill-state";

export function SkillGap(props: SkillProps) {
  const { years } = props;
  const state = useSkillGap(props);
  const { report, settled, view } = state;

  return (
    <>
      <SkillManifest props={props} state={state} />
      {/* Read out after a press, so a screen reader hears the new result without leaving the control. */}
      <p role="status" className="sr-only">
        {!settled
          ? ""
          : !report.enough
            ? "Too few roles here to count a match"
            : view.stack.length === 0
              ? "The stack is empty"
              : `${percent(report.match.now)} of ${years.now} roles match: ${things(report.matched, "role", "roles")} at ${things(report.companies.matched, "company", "companies")}`}
      </p>

      <Sheet className="mt-4">
        <CardHead title="What is counted" />
        <dl className="mt-5 grid gap-x-8 gap-y-5 text-[13px] leading-snug sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["A match", "A role matches when your stack holds at least half of the technologies it names."],
            ["The roles", `Your match counts the roles of ${years.now} that name at least one technology. A role that names none is left out.`],
            ["A technology", "Any the post names for the role: asked for, nice to have, or the company’s stack."],
            ["A company", "Counted once, when at least one of its roles matches."],
            ["Pay", "The median of the matching roles that state pay. Under five of them, no figure."],
          ].map(([term, meaning]) => (
            <div key={term}>
              <dt className="font-medium text-ink">{term}</dt>
              <dd className="mt-0.5 text-ink-2">{meaning}</dd>
            </div>
          ))}
        </dl>
      </Sheet>
    </>
  );
}
