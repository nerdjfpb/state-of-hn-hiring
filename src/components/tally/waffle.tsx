/**
 * "Out of every 100": a share as a 10 by 10 grid of small squares, one grid
 * for each year. A filled square is one in a hundred; last year's are hatched
 * and this year's are solid, like every other mark of the system.
 *
 * Use it for a share a reader should feel as a count ("26 in 100 roles").
 * For a trend over months, use YearLines.
 */
import { formatValue } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { wait } from "./motion";
import type { YearFigure, YearPair } from "@/lib/dashboard/figures";

interface WafflePairProps extends YearFigure {
  years: YearPair;
  /** What one square is one-in-a-hundred of: "roles". */
  of: string;
}

function Waffle({ share, year, name, of }: { share: number | null; year: "now" | "before"; name: string; of: string }) {
  const filled = Math.round(share ?? 0);
  return (
    <figure className="min-w-0" data-tip={tip({ title: name, rows: [{ mark: year === "now" ? "solid" : "hatch", label: `of ${of}`, value: formatValue(share, "percent") }] })}>
      <div className="draw-up grid grid-cols-10 gap-[3px]" style={wait(year === "now" ? 140 : 0)} role="img" aria-label={`${name}: ${filled} of every 100 ${of}`}>
        {Array.from({ length: 100 }, (_, cell) => {
          // Squares fill from the bottom row up, each row from the left.
          const rank = (9 - Math.floor(cell / 10)) * 10 + (cell % 10);
          return <span key={cell} className={`aspect-square rounded-[2.5px] ${rank < filled ? (year === "now" ? "bg-accent" : "hatch") : "bg-well"}`} />;
        })}
      </div>
      <figcaption className="mt-2 text-xs leading-tight text-ink-2">
        <span className="font-medium text-ink">{name}</span>
        <span className="num block">{share === null ? "no roles" : `${filled} of 100`}</span>
      </figcaption>
    </figure>
  );
}

export function WafflePair({ years, now, before, of }: WafflePairProps) {
  return (
    <div className="grid max-w-[360px] grid-cols-2 gap-6">
      <Waffle share={before} year="before" name={years.before} of={of} />
      <Waffle share={now} year="now" name={years.now} of={of} />
    </div>
  );
}
