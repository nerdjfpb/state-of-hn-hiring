"use client";

/**
 * The preview on the skill gap page (skill-manifest.tsx): what a change to
 * the stack would do before it is made, and the bar that draws it.
 *
 * A preview is counted in the browser, from the roles the page has loaded
 * (lib/dashboard/skills.ts, previewOf). Until they are here, the page draws
 * the previews the server worked out for the example stack.
 *
 * One colour rule: orange is what the change would unlock.
 */
import { useMemo } from "react";
import { previewOf, type Preview, type SkillReport } from "@/lib/dashboard/skills";
import { count } from "./skill-format";
import type { SkillProps, SkillState } from "./skill-state";

/** A set of technologies as one string, whatever their order. A name holds no line break, so a line break can part them. */
const keyOf = (add: string[]) => [...add].sort().join("\n");
const namesOf = (key: string) => (key === "" ? [] : key.split("\n"));

/**
 * What each set of technologies would change, in the order the sets are
 * given. Null for a set that cannot be answered: an empty one, too few roles
 * within the filters, or (before the roles have loaded) one the server did
 * not work out.
 */
export function usePreviews(props: SkillProps, state: SkillState, sets: string[][]): (Preview | null)[] {
  const { years, initialPreviews } = props;
  const { roles, view } = state;
  // The sets as one string: a new array of the same names must not count everything again.
  const asked = JSON.stringify(sets.map(keyOf));
  return useMemo(
    () =>
      (JSON.parse(asked) as string[]).map((key) => {
        if (key === "") return null;
        if (roles) return previewOf(roles, years, view.filters, view.stack, namesOf(key));
        return initialPreviews.find((entry) => keyOf(entry.add) === key) ?? null;
      }),
    [asked, roles, years, view, initialPreviews],
  );
}

/** The technologies of the path, in its order: the best one to add, then the best after it. */
export const stepsOf = (report: SkillReport): string[] => report.path.flatMap((step) => (step.skill === null ? [] : [step.skill]));

/** A technology as a package would be named on a command line: "AI Agents" is "ai-agents". */
export const slug = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

/** What a share on these cards is a share of: "Out of the 3,503 roles of 2026 that name a technology (backend roles)". */
export function basisOf(report: SkillReport, year: string, words: string): string {
  return `Out of the ${count(report.roles.now)} roles of ${year} that name a technology${words ? ` (${words.charAt(0).toLowerCase()}${words.slice(1)})` : ""}`;
}

/**
 * The match as one bar, on a black card: the roles that match now (white),
 * the roles the change would unlock (orange), and the rest. The two shares
 * are in percent of the same roles. A press moves the bar; it is a
 * transition, so a second press carries on from where the bar is.
 */
export function MatchBar({ now, after, className = "" }: { now: number; after: number; className?: string }) {
  const gap = after > now ? "2px" : "0px";
  return (
    <div className={`relative h-3.5 overflow-hidden rounded-mark bg-well ${className}`} aria-hidden>
      <span className="meter-fill absolute inset-0 bg-accent" style={{ clipPath: `inset(0 ${100 - after}% 0 calc(${now}% + ${gap}))` }} />
      <span className="meter-fill absolute inset-0 bg-ink" style={{ clipPath: `inset(0 ${100 - now}% 0 0)` }} />
    </div>
  );
}

/** The key of the bar. `unlocked` names the orange part: what the change is called on that card. */
export function MatchKey({ unlocked, className = "" }: { unlocked: string; className?: string }) {
  const entry = "inline-flex items-center gap-1.5";
  const dot = "size-2.5 shrink-0 rounded-[3px]";
  return (
    <p className={`flex flex-wrap gap-x-4 gap-y-1.5 text-xs leading-none text-ink-2 ${className}`}>
      <span className={entry}>
        <span aria-hidden className={`${dot} bg-ink`} />
        Match now
      </span>
      <span className={entry}>
        <span aria-hidden className={`${dot} bg-accent`} />
        {unlocked}
      </span>
      <span className={entry}>
        <span aria-hidden className={`${dot} bg-well`} />
        No match yet
      </span>
    </p>
  );
}
