/**
 * A ranked list of things whose share moved between the two years: a name,
 * the two bars, this year's share, and the change in points.
 *
 * Tighter than PairRows (one line per row), for lists of five to fifteen.
 *
 * A row whose `before` is null was not in last year's list (a ranking keeps
 * only its top entries). It gets no hatched bar and a dash, never a zero.
 */
import { formatValue } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import type { YearPair } from "@/lib/dashboard/figures";
import { Delta } from "./chip";
import { delayOf, wait } from "./motion";
import { Empty } from "./surface";

export interface ShiftRow {
  label: string;
  now: number | null; // percent
  before: number | null; // percent; null when last year's list does not hold the row
  points: number | null; // the change as printed: pointsBetween(now, before)
}

interface ShiftRowsProps {
  years: YearPair;
  rows: ShiftRow[];
  /** The value of a full-width bar. Left out, it is the largest value in the rows. */
  top?: number;
  /** "wide" when the names are two words or more: "PostgreSQL + TypeScript". */
  labels?: "narrow" | "wide";
  /** Shown when there are no rows. */
  empty?: string;
  /** True draws a faint full-width track behind the bars, so a share of 1% under a first row of 48% reads as a short bar and not as a stray dot. */
  track?: boolean;
  /** "change" when the rows are ranked by their change and not by their share: the share is then printed quieter, so the change is the number that is read first. */
  by?: "share" | "change";
}

const LABELS = {
  narrow: "grid-cols-[minmax(0,5.5rem)_1fr_3rem_auto] sm:grid-cols-[minmax(0,9rem)_1fr_3rem_auto]",
  wide: "grid-cols-[minmax(0,7.5rem)_1fr_3rem_auto] sm:grid-cols-[minmax(0,12rem)_1fr_3rem_auto]",
};

export function ShiftRows({ years, rows, top, labels = "narrow", empty = "Not enough job posts here. Try a wider role or work mode.", track = false, by = "share" }: ShiftRowsProps) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  const scale = top ?? Math.max(0, ...rows.flatMap((row) => [row.now ?? 0, row.before ?? 0]));
  const width = (value: number | null) => `${scale > 0 ? Math.min(100, ((value ?? 0) / scale) * 100) : 0}%`;
  return (
    <ul className="flex flex-col">
      {rows.map((row, position) => (
        <li
          key={row.label}
          className={`-mx-2 grid items-center gap-x-3 rounded-xl px-2 py-1.5 data-[active]:bg-well ${LABELS[labels]}`}
          data-tip={tip({
            title: row.label,
            rows: [
              { mark: "solid", label: years.now, value: formatValue(row.now, "percent") },
              { mark: "hatch", label: years.before, value: formatValue(row.before, "percent") },
            ],
            note: row.points === null ? `Not in the ${years.before} list` : `${formatValue(row.points, "points")} against ${years.before}`,
          })}
        >
          {/* Cut with "…" from `sm` up, where the pointer shows the whole name. On a phone it takes a second line (see solo-rows.tsx). */}
          <span className="text-[13px] break-words text-ink max-sm:leading-tight sm:truncate">{row.label}</span>
          <span className={`grid gap-[3px] ${track ? "rounded-r-mark bg-well" : ""}`}>
            <span className="draw-right block h-2 rounded-r-mark bg-accent" style={{ width: width(row.now), minWidth: 2, ...wait(delayOf(position, 8) + 80) }} />
            {row.before === null ? <span className="block h-2" /> : <span className="draw-fade hatch block h-2 rounded-r-mark" style={{ width: width(row.before), minWidth: 2, ...wait(delayOf(position, 8)) }} />}
          </span>
          <span className={`num text-right text-[13px] ${by === "change" ? "text-ink-2" : "font-medium text-ink"}`}>{formatValue(row.now, "percent")}</span>
          <span className="flex w-[4.75rem] justify-end">
            {row.points === null ? <span className="px-2 text-xs text-ink-2">–</span> : <Delta value={row.points} kind="points" against={years.before} />}
          </span>
        </li>
      ))}
    </ul>
  );
}
