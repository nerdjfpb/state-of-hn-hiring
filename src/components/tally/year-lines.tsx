/**
 * Two years as two lines over the same twelve months: this year a solid orange
 * line, last year a thin line with the hatch under it.
 *
 * The lines are an SVG stretched to the box (their strokes keep their width).
 * Everything else is HTML laid over it by percentage: the hatch (a block cut to
 * the shape of last year's line), the dots, the scale and the hover columns.
 * That keeps the hatch at its true angle and the text sharp at any width.
 *
 * When last year has no values at all (a figure the first year of the data
 * cannot have), only this year's line is drawn.
 */
import { formatTick, formatValue, niceTicks, type NumberKind } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import type { YearPair, YearSeries } from "@/lib/dashboard/figures";
import { wait } from "./motion";

interface YearLinesProps {
  years: YearPair;
  /** The twelve month names. */
  months: string[];
  values: YearSeries;
  kind?: NumberKind;
}

interface Point {
  x: number; // 0 to 100, left to right
  y: number; // 0 to 100, top to bottom
}

export function YearLines({ years, months, values, kind = "percent" }: YearLinesProps) {
  const highest = Math.max(0, ...values.now.map((value) => value ?? 0), ...values.before.map((value) => value ?? 0));
  const ticks = niceTicks(highest, 3);
  const top = ticks[ticks.length - 1];
  const points = (series: (number | null)[]): (Point | null)[] => series.map((value, position) => (value === null ? null : { x: ((position + 0.5) / series.length) * 100, y: 100 - (value / top) * 100 }));
  const now = points(values.now);
  const before = points(values.before);

  /** A path through the points; a missing month lifts the pen. */
  const path = (series: (Point | null)[]) => series.map((point, position) => (point ? `${position > 0 && series[position - 1] ? "L" : "M"}${point.x.toFixed(2)} ${point.y.toFixed(2)}` : "")).join(" ");
  const drawn = (series: (Point | null)[]) => series.filter((point): point is Point => point !== null);
  const area = drawn(before);
  const last = (series: (Point | null)[]) => drawn(series).at(-1);
  const oneYear = area.length === 0;

  return (
    <div>
      <div className="relative h-36">
        {ticks.slice(1).map((tick) => (
          <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ top: `${100 - (tick / top) * 100}%` }}>
            <span className="num absolute -top-px left-0 -translate-y-1/2 bg-sheet pr-1.5 text-[11px] leading-none text-ink-2">{formatTick(tick, kind)}</span>
          </div>
        ))}
        {area.length > 1 && (
          <div
            className="draw-fade hatch bare absolute inset-0"
            style={{ clipPath: `polygon(${area[0].x}% 100%, ${area.map((point) => `${point.x.toFixed(2)}% ${point.y.toFixed(2)}%`).join(", ")}, ${area[area.length - 1].x}% 100%)` }}
          />
        )}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="draw-right draw-line absolute inset-0 size-full overflow-visible" aria-hidden>
          <path d={path(before)} fill="none" stroke="var(--hatch)" strokeWidth={1.25} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          <path d={path(now)} fill="none" stroke="var(--accent)" strokeWidth={2.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        {[last(before)].map((point) => point && <span key="before" className="draw-fade absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--hatch)] bg-sheet" style={{ left: `${point.x}%`, top: `${point.y}%`, ...wait(650) }} />)}
        {[last(now)].map((point) => point && <span key="now" className="draw-fade absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-sheet" style={{ left: `${point.x}%`, top: `${point.y}%`, ...wait(650) }} />)}
        <div className="absolute inset-0 grid border-b border-ink-3" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
          {months.map((month, position) => (
            <div
              key={month}
              className="rounded-t-lg data-[active]:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)]"
              data-tip={tip({
                title: month,
                rows: [
                  { mark: "solid", label: years.now, value: formatValue(values.now[position], kind) },
                  ...(oneYear ? [] : [{ mark: "hatch" as const, label: years.before, value: formatValue(values.before[position], kind) }]),
                ],
              })}
            />
          ))}
        </div>
      </div>
      <div className="mt-1.5 grid text-center text-[11px] leading-none text-ink-2" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }} aria-hidden>
        {months.map((month, position) => (
          // Every other name, so the row fits a narrow card.
          <span key={month}>{position % 2 === 0 ? month : ""}</span>
        ))}
      </div>
    </div>
  );
}
