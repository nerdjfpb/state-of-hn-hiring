/**
 * Pay for a list of groups (roles, levels, technologies), on one scale.
 *
 * Each row shows this year's salaries as a band from the 25th to the 75th
 * percentile with a solid dot at the median, and last year's median as a
 * hollow dot. Solid for this year and hollow for last year is the same rule
 * as the bars of the system, drawn as a dot.
 *
 * The scale does not start at zero: a band shows where salaries sit, not how
 * much of something there is, so its length is not read as an amount.
 *
 * Every row prints how many salaries it stands on, under its name: a median of
 * 39 salaries moves far more easily than one of 600.
 *
 * `band={false}` leaves the band out and joins the two medians with a line.
 * The scale then covers the medians only, so a gap of a few thousand dollars
 * between the years can be seen.
 */
import { formatTick, formatValue, niceRange } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { payChange, type YearPair } from "@/lib/dashboard/figures";
import { Delta } from "./chip";
import { delayOf, wait } from "./motion";
import { Empty } from "./surface";

export interface PayRow {
  label: string;
  /** The whole name, when `label` is a short form of it. It is the title of the hover readout. */
  full?: string;
  /** This year: the 25th percentile, the median and the 75th percentile, in US dollars a year. */
  low: number;
  mid: number;
  high: number;
  /** Last year's median; null when last year had too few salaries. */
  before: number | null;
  /** The salaries behind this year's figures. */
  count: number;
  /** The salaries behind last year's median, when known. */
  countBefore?: number;
  /** The row the reader picked in the filter bar. */
  strong?: boolean;
}

/** The name, the scale, the median with its change. `dense` is for a card half the width of the page: a shorter name column, and a name on every other mark of the scale. */
const COLUMNS = {
  wide: "grid grid-cols-[minmax(0,6.5rem)_1fr_3.25rem] gap-x-3 sm:grid-cols-[minmax(0,11rem)_1fr_8.75rem]",
  dense: "grid grid-cols-[minmax(0,6.5rem)_1fr_3.25rem] gap-x-3 sm:grid-cols-[minmax(0,8.5rem)_1fr_8.75rem]",
};
const BAND = "bg-[color-mix(in_srgb,var(--accent)_26%,transparent)]";

export function PayRows({ years, rows, dense = false, band = true }: { years: YearPair; rows: PayRow[]; dense?: boolean; band?: boolean }) {
  const columns = COLUMNS[dense ? "dense" : "wide"];
  if (rows.length === 0) return <Empty>Fewer than 5 salaries with these filters. Choose a wider role or work mode.</Empty>;
  const values = rows.flatMap((row) => [...(band ? [row.low, row.high] : [row.mid]), ...(row.before === null ? [] : [row.before])]);
  // Without the band the medians are all there is: some room is left on both sides, so two close medians do not sit at the two ends.
  const room = band ? 0 : Math.max(10_000, (Math.max(...values) - Math.min(...values)) / 2);
  const [lowest, highest] = [Math.min(...values) - room, Math.max(...values) + room];
  const marks = niceRange(lowest, highest, 4);
  // The scale ends half a step past the figures at most, not at the next full mark: a lowest figure of $95K starts the scale at $75K, not at $50K.
  const half = (marks[1] - marks[0]) / 2;
  const [first, last] = [Math.floor(lowest / half) * half, Math.ceil(highest / half) * half];
  const ticks = marks.filter((mark) => mark >= first && mark <= last);
  const at = (value: number) => ((value - first) / (last - first)) * 100;

  return (
    <div className="flex h-full flex-col">
      <div className={`${columns} mb-1 text-[11px] leading-none text-ink-2`} aria-hidden>
        <span />
        <div className="relative h-3">
          {ticks.map((tick, position) => (
            // On a phone, and in a dense chart, every other mark has its name.
            <span key={tick} className={`num absolute -translate-x-1/2 ${position % 2 === 1 ? (dense ? "hidden" : "hidden sm:inline") : ""}`} style={{ left: `${at(tick)}%` }}>
              {formatTick(tick, "usd")}
            </span>
          ))}
        </div>
        <span />
      </div>
      <ul>
        {rows.map((row, position) => {
          const change = payChange(row.mid, row.before);
          const [from, to] = [Math.min(row.mid, row.before ?? row.mid), Math.max(row.mid, row.before ?? row.mid)];
          const start = delayOf(position, 8);
          return (
            <li
              key={row.label}
              className={`${columns} -mx-2 items-center rounded-xl px-2 py-2 data-[active]:bg-well`}
              data-tip={tip({
                title: row.full ?? row.label,
                rows: [
                  { mark: "solid", label: `median, ${years.now}`, value: formatValue(row.mid, "usd") },
                  ...(band ? [{ label: `middle half, ${years.now}`, value: `${formatValue(row.low, "usd")} to ${formatValue(row.high, "usd")}` }] : []),
                  { mark: "hatch", label: `median, ${years.before}`, value: formatValue(row.before, "usd") },
                ],
                note: `${formatValue(row.count, "count")} salaries in ${years.now}${row.countBefore ? `, ${formatValue(row.countBefore, "count")} in ${years.before}` : ""}`,
              })}
            >
              <span className="min-w-0">
                {/* Cut with "…" from `sm` up, where the pointer shows the whole name. On a phone it takes a second line (see solo-rows.tsx). */}
                <span className={`block text-[13px] leading-tight break-words text-ink sm:truncate ${row.strong ? "font-semibold" : ""}`}>{row.label}</span>
                <span className="num block truncate text-[11px] leading-tight text-ink-2">{formatValue(row.count, "count")} salaries</span>
              </span>
              <div className="relative h-4">
                {ticks.map((tick) => (
                  <span key={tick} className="absolute inset-y-0 border-l border-line" style={{ left: `${at(tick)}%` }} />
                ))}
                {band ? (
                  <span className={`draw-right absolute top-1/2 h-2 -translate-y-1/2 rounded-full ${BAND}`} style={{ left: `${at(row.low)}%`, width: `${Math.max(0.5, at(row.high) - at(row.low))}%`, ...wait(start) }} />
                ) : (
                  <span className="draw-fade absolute top-1/2 h-0.5 -translate-y-1/2 bg-ink-3" style={{ left: `${at(from)}%`, width: `${at(to) - at(from)}%`, ...wait(start + 100) }} />
                )}
                {row.before !== null && <span className="draw-fade absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-ink-3 bg-sheet" style={{ left: `${at(row.before)}%`, ...wait(start + 200) }} />}
                <span className="draw-fade absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-sheet" style={{ left: `${at(row.mid)}%`, ...wait(start + 300) }} />
              </div>
              <span className="flex items-center justify-end gap-2">
                <span className="num text-[13px] font-medium text-ink">{formatValue(row.mid, "usd")}</span>
                <span className="hidden w-[4.5rem] justify-end sm:flex">{change === null ? <span className="text-xs text-ink-2">–</span> : <Delta value={change} kind="percent" against={years.before} />}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-accent" aria-hidden />
          Median, {years.now}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-[1.5px] border-ink-3" aria-hidden />
          Median, {years.before}
        </span>
        {band && (
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-5 rounded-full ${BAND}`} aria-hidden />
            Middle half of {years.now} salaries
          </span>
        )}
      </p>
    </div>
  );
}
