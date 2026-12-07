/**
 * One figure over many years as a single line: the long view behind the two
 * years the site compares.
 *
 * The line is grey, because most of it belongs to neither year. The months of
 * this year are drawn over it in orange, so the reader can see where "now" is.
 */
import { formatTick, formatValue, niceTicks, type NumberKind } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";

export interface HistoryPoint {
  /** "Mar 2019", for the hover readout. */
  label: string;
  value: number | null;
  /** A name under the axis at this point: "2019". Most points have none. */
  tick?: string;
  /** True for the months of this year. */
  now?: boolean;
  /** One more line for the hover readout: "so far" for a thread that is still open. */
  note?: string;
}

/** A label on the chart beside one of its points: the peak, this year. */
export interface HistoryMark {
  /** The place of the point in `points`. */
  position: number;
  label: string;
}

interface HistoryLineProps {
  points: HistoryPoint[];
  /** What a value is, for the hover readout: "top-level comments". */
  unit: string;
  kind?: NumberKind;
  /** Labels printed on the chart, each above its point. */
  marks?: HistoryMark[];
}

export function HistoryLine({ points, unit, kind = "count", marks = [] }: HistoryLineProps) {
  const highest = Math.max(0, ...points.map((point) => point.value ?? 0));
  const ticks = niceTicks(highest, 3);
  const top = ticks[ticks.length - 1];
  const x = (position: number) => ((position + 0.5) / points.length) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  /** A path through the points that pass `keep`; a missing month lifts the pen. */
  const path = (keep: (point: HistoryPoint, position: number) => boolean) => {
    let down = false;
    return points
      .map((point, position) => {
        if (point.value === null || !keep(point, position)) {
          down = false;
          return "";
        }
        const step = `${down ? "L" : "M"}${x(position).toFixed(2)} ${y(point.value).toFixed(2)}`;
        down = true;
        return step;
      })
      .join(" ");
  };
  // This year's line starts at the month before it, so the two lines join.
  const firstNow = points.findIndex((point) => point.now);

  return (
    <div>
      <div className="relative h-40">
        {ticks.slice(1).map((tick) => (
          <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ top: `${y(tick)}%` }}>
            <span className="num absolute -top-px left-0 -translate-y-1/2 bg-sheet pr-1.5 text-[11px] leading-none text-ink-2">{formatTick(tick, kind)}</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="draw-right draw-line absolute inset-0 size-full overflow-visible" aria-hidden>
          <path d={path(() => true)} fill="none" stroke="var(--ink-3)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          {firstNow !== -1 && <path d={path((_, position) => position >= firstNow - 1)} fill="none" stroke="var(--accent)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
        </svg>
        {marks.map((mark) => {
          const value = points[mark.position]?.value;
          if (value === null || value === undefined) return null;
          // A label near the right edge ends at its point, so it stays inside the chart.
          const atEnd = x(mark.position) > 80;
          return (
            <div key={mark.label} className="draw-fade pointer-events-none absolute" style={{ left: `${x(mark.position)}%`, top: `${y(value)}%` }} aria-hidden>
              <span className="absolute -top-[3px] -left-[3px] size-1.5 rounded-full bg-ink" />
              <span className={`num absolute bottom-2 text-[11px] leading-none whitespace-nowrap text-ink [-webkit-text-stroke:3px_var(--sheet)] [paint-order:stroke_fill] ${atEnd ? "right-0" : "left-0 -translate-x-1/2"}`}>{mark.label}</span>
            </div>
          );
        })}
        <div className="absolute inset-0 grid border-b border-ink-3" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
          {points.map((point) => (
            <div
              key={point.label}
              className="data-[active]:bg-[color-mix(in_srgb,var(--ink)_12%,transparent)]"
              data-tip={tip({ title: point.label, rows: [{ mark: point.now ? "solid" : undefined, label: unit, value: point.value === null ? "no thread" : formatValue(point.value, kind) }], note: point.note })}
            />
          ))}
        </div>
      </div>
      <div className="relative mt-1.5 h-3 text-[11px] leading-none text-ink-2" aria-hidden>
        {points.map((point, position) => point.tick && (
          <span key={point.label} className="absolute -translate-x-1/2" style={{ left: `${x(position)}%` }}>
            {point.tick}
          </span>
        ))}
      </div>
    </div>
  );
}
