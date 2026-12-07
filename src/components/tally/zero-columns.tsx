/**
 * Changes as columns around a zero line: a column above the line is a rise,
 * one below it is a fall, and the number is printed at its end.
 *
 * `tone="now"` is for this year's change against last year: a fall is orange
 * and a rise is ink, so the few months that go the other way stand out.
 * `tone="plain"` (grey) is for a figure over many years, such as the usual
 * size of each calendar month; a column marked `strong` is drawn in ink.
 */
import { tip, type TipRow } from "@/components/charts/tip";
import { delayOf, stagger, wait } from "./motion";

export interface ZeroColumn {
  label: string;
  /** The change in percent; null when there is nothing to compare. */
  value: number | null;
  /** More lines for the hover readout. */
  rows?: TipRow[];
  note?: string;
  /** With `tone="plain"`: the column a reader should see first, drawn in ink. */
  strong?: boolean;
}

interface ZeroColumnsProps {
  columns: ZeroColumn[];
  /** What a value is, for the hover readout: "against 2025". */
  unit: string;
  tone?: "now" | "plain";
}

const whole = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.round(Math.abs(value))}%`;
const exact = (value: number | null) => (value === null ? "–" : `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`);

export function ZeroColumns({ columns, unit, tone = "now" }: ZeroColumnsProps) {
  const up = Math.max(0, ...columns.map((column) => column.value ?? 0));
  const down = Math.max(0, ...columns.map((column) => -(column.value ?? 0)));
  const span = up + down || 1;
  const zero = (up / span) * 100; // where the zero line is, in percent from the top
  const grid = { gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` };

  return (
    <div>
      {/* The margin above and below is where the numbers at the ends of the tallest columns go. */}
      <div className="relative my-5 h-40">
        <div className="absolute inset-0 grid" style={grid}>
          {columns.map((column, position) => {
            const size = column.value === null ? 0 : (Math.abs(column.value) / span) * 100;
            const rising = (column.value ?? 0) >= 0;
            const fill = tone === "now" ? (rising ? "bg-ink" : "bg-accent") : column.strong ? "bg-ink" : "bg-ink-3";
            return (
              <div
                key={column.label}
                className="relative rounded-lg data-[active]:bg-well"
                data-tip={tip({ title: column.label, rows: [{ mark: tone === "now" && !rising ? "solid" : undefined, label: unit, value: exact(column.value) }, ...(column.rows ?? [])], note: column.note })}
              >
                {column.value !== null && (
                  <>
                    <div className={`absolute left-1/2 w-[58%] max-w-9 -translate-x-1/2 ${rising ? "draw-up rounded-t-mark" : "draw-down rounded-b-mark"} ${fill}`} style={{ ...(rising ? { bottom: `${100 - zero}%` } : { top: `${zero}%` }), height: `${size}%`, minHeight: 2, ...stagger(position, columns.length, 280) }} />
                    <span className="draw-fade num absolute left-1/2 hidden -translate-x-1/2 text-[11px] leading-none whitespace-nowrap text-ink sm:block" style={{ ...(rising ? { bottom: `calc(${100 - zero + size}% + 4px)` } : { top: `calc(${zero + size}% + 4px)` }), ...wait(260 + delayOf(position, columns.length, 280)) }}>
                      {whole(column.value)}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="pointer-events-none absolute inset-x-0 border-t border-ink-3" style={{ top: `${zero}%` }} />
      </div>
      <div className="grid text-center text-[11px] leading-none text-ink-2" style={grid} aria-hidden>
        {columns.map((column, position) => (
          // Every other name on a phone, so the row fits.
          <span key={column.label} className={position % 2 === 1 ? "hidden sm:block" : ""}>
            {column.label}
          </span>
        ))}
      </div>
    </div>
  );
}
