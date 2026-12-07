/**
 * The main chart of the Tally system: each month of this year beside the same
 * month of last year, in four quarters.
 *
 * Each quarter is a well with its own total and its change, so the chart can
 * be read at three depths: the four changes, the twelve pairs, and (on hover)
 * each number.
 *
 * It is drawn in HTML, not SVG: the bars are plain blocks whose height is a
 * percentage, so the chart reflows on a phone and its text stays sharp.
 */
import { formatValue } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { changePercent, type YearPair, type YearSeries } from "@/lib/dashboard/figures";
import { Delta, toneOf } from "./chip";
import { delayOf, wait } from "./motion";

interface YearColumnsProps {
  years: YearPair;
  /** The twelve month names. */
  months: string[];
  values: YearSeries;
  /** Whether more is good news for someone looking for work, for the colour of the changes. */
  upIsGood?: boolean;
  /**
   * True when the months cannot be added up: a company that posts in three
   * months is one company, not three. The figure of a quarter is then its
   * average month.
   */
  average?: boolean;
  /**
   * The place of a month of this year whose thread is still taking posts
   * (0 for January). Its quarter says so beside its total: "Dec so far".
   * The bars and the numbers are drawn as they stand.
   */
  open?: number;
}

const QUARTERS = [0, 1, 2, 3].map((quarter) => [0, 1, 2].map((offset) => quarter * 3 + offset));

export function YearColumns({ years, months, values, upIsGood, average, open }: YearColumnsProps) {
  // The tallest bar fills 84% of the height, which leaves room for the number above it.
  const highest = Math.max(1, ...values.now.map((value) => value ?? 0), ...values.before.map((value) => value ?? 0));
  const height = (value: number | null) => `${((value ?? 0) / highest) * 84}%`;

  return (
    <div className="grid h-full grid-cols-2 gap-2 xl:grid-cols-4">
      {QUARTERS.map((positions, quarter) => {
        // A quarter is compared over the months that both years have.
        const shared = positions.filter((position) => values.now[position] !== null && values.before[position] !== null);
        const now = shared.reduce((sum, position) => sum + (values.now[position] ?? 0), 0);
        const before = shared.reduce((sum, position) => sum + (values.before[position] ?? 0), 0);
        const change = shared.length > 0 ? changePercent(now, before) : null;
        const soFar = open !== undefined && shared.includes(open);
        return (
          <div key={quarter} className="flex flex-col rounded-well bg-well p-3 pb-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-2">
                {months[positions[0]]} to {months[positions[2]]}
              </span>
              <Delta value={change} kind="percent" tone={toneOf(change, upIsGood)} against={years.before} />
            </div>
            <div className="figure mt-2 flex flex-wrap items-baseline gap-x-1.5 text-[30px] text-ink">
              {shared.length > 0 ? formatValue(average ? now / shared.length : now, "count") : "–"}
              {shared.length > 0 && (average || soFar) && (
                <span className="text-xs font-normal tracking-normal whitespace-nowrap text-ink-2">{[average ? "a month" : "", soFar ? `${months[open ?? 0]} so far` : ""].filter(Boolean).join(", ")}</span>
              )}
            </div>
            <div className="mt-2 flex min-h-36 flex-1 gap-1">
              {positions.map((position) => {
                const thisYear = values.now[position];
                const lastYear = values.before[position];
                const monthChange = thisYear !== null && lastYear !== null ? changePercent(thisYear, lastYear) : null;
                return (
                  <div
                    key={position}
                    className="flex min-w-0 flex-1 flex-col rounded-xl px-0.5 pb-1 data-[active]:bg-sheet"
                    data-tip={tip({
                      title: months[position],
                      rows: [
                        { mark: "solid", label: years.now, value: formatValue(thisYear, "count") },
                        { mark: "hatch", label: years.before, value: formatValue(lastYear, "count") },
                      ],
                      note: monthChange === null ? undefined : `${formatValue(monthChange, "signed_percent")} against ${years.before}${position === open ? ", so far" : ""}`,
                    })}
                  >
                    <div className="flex min-h-0 flex-1 items-end justify-center gap-[3px]">
                      {lastYear !== null && <div className="draw-fade hatch w-[42%] max-w-6 rounded-t-mark" style={{ height: height(lastYear) }} />}
                      {thisYear !== null && (
                        <div className="relative flex h-full w-[42%] max-w-6 items-end">
                          <div className="draw-up w-full rounded-t-mark bg-accent" style={{ height: height(thisYear), ...wait(80 + delayOf(position, 12, 280)) }} />
                          <span className="draw-fade num absolute left-1/2 -translate-x-1/2 text-[11px] leading-none text-ink [-webkit-text-stroke:3px_var(--well)] [paint-order:stroke_fill]" style={{ bottom: `calc(${height(thisYear)} + 4px)`, ...wait(330 + delayOf(position, 12, 280)) }}>
                            {formatValue(thisYear, "count")}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="mt-1.5 text-center text-[11px] leading-none text-ink-2">{months[position]}</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
