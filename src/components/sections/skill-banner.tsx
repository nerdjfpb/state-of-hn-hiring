/**
 * The way from the overview to the skill gap page.
 *
 * A reader who scrolls the charts would not find the skill gap unless they
 * pressed its name in the top bar. This card, the last of the overview, asks
 * the question that page answers and links to it: one button for an empty
 * start, and three starting stacks (the technologies of frontend, backend and
 * AI work that this year’s roles of that kind name most, from the data).
 *
 * It is a link, not a chart: no share button and no figure.
 */
import Link from "next/link";
import { Sheet } from "@/components/tally/surface";
import type { YearPair } from "@/lib/dashboard/figures";
import { starterStacks } from "@/lib/dashboard/skill-props";
import { stackToQuery } from "@/lib/dashboard/skills";

const SKILL_GAP = "/skill-gap";

export function SkillBanner({ years, className = "" }: { years: YearPair; className?: string }) {
  return (
    <Sheet className={`flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10 ${className}`} data-reveal>
      <div className="min-w-0">
        <h3 className="font-display text-[24px] leading-tight font-head tracking-title text-balance text-ink">How much of {years.now} hiring matches your stack?</h3>
        <p className="mt-1.5 max-w-[58ch] text-[13px] leading-snug text-ink-2">Pick the technologies you know. See how many roles match, and which one skill adds the most.</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link href={SKILL_GAP} className="press inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-4 py-2 text-[13px] leading-none font-medium whitespace-nowrap text-sheet">
          Check your stack <span aria-hidden>→</span>
        </Link>
        {starterStacks().map((start) => (
          <Link
            key={start.label}
            href={`${SKILL_GAP}?stack=${stackToQuery(start.stack)}`}
            title={start.stack.join(", ")}
            className="press inline-flex items-center rounded-full border border-transparent bg-well px-3 py-2 text-[13px] leading-none whitespace-nowrap text-ink transition-colors duration-150 hover:border-line"
          >
            {start.label}
          </Link>
        ))}
      </div>
    </Sheet>
  );
}
