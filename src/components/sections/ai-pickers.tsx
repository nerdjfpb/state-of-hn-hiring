"use client";

/**
 * The card of the AI page where the reader picks a kind of role and sees its
 * share of roles month by month, in the two years.
 *
 * One chart with a line for each kind would need four colours, and on this
 * site a solid orange line is this year and the hatch is last year. So the
 * kinds take turns in the same chart instead.
 *
 * The numbers arrive as props from the server, already cut to the active
 * filters: no request leaves the browser.
 */
import { useState } from "react";
import { formatValue } from "@/components/charts/format";
import { Delta } from "@/components/tally/chip";
import { Empty, Figure } from "@/components/tally/surface";
import { YearLines } from "@/components/tally/year-lines";
import type { YearPair, YearSeries } from "@/lib/dashboard/figures";

const PILL = "press rounded-full border px-3.5 py-1.5 text-[13px] leading-none font-medium whitespace-nowrap transition-colors duration-150";

export interface KindSeries {
  key: string;
  /** The name on the button: "Applied AI". */
  short: string;
  /** What the role is, for the line under the figure: "applied AI work". */
  what: string;
  /** Share of the year's roles, in percent. */
  now: number | null;
  before: number | null;
  points: number | null;
  monthly: YearSeries;
}

export function KindLines({ years, months, kinds }: { years: YearPair; months: string[]; kinds: KindSeries[] }) {
  const [key, setKey] = useState(kinds[0]?.key ?? "");
  const chosen = kinds.find((kind) => kind.key === key) ?? kinds[0];
  if (!chosen) return <Empty>No roles here. Try a wider role or work mode.</Empty>;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {kinds.map((kind) => (
          <button
            key={kind.key}
            type="button"
            aria-pressed={kind.key === chosen.key}
            onClick={() => setKey(kind.key)}
            className={`${PILL} ${kind.key === chosen.key ? "border-ink bg-ink text-sheet" : "border-line bg-well text-ink hover:border-ink"}`}
          >
            {kind.short}
          </button>
        ))}
      </div>
      <div className="mt-5 mb-5">
        <Figure value={formatValue(chosen.now, "percent")} caption={`of ${years.now} roles are ${chosen.what} | ${formatValue(chosen.before, "percent")} in ${years.before}`}>
          <Delta value={chosen.points} kind="points" against={years.before} />
        </Figure>
      </div>
      <YearLines years={years} months={months} values={chosen.monthly} />
    </div>
  );
}
