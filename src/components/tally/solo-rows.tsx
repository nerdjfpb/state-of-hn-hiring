/**
 * A ranked list with one bar per row, for figures that have no second year
 * beside them.
 *
 * `tone="now"` draws the bars in orange: the figures are this year's.
 * `tone="plain"` draws them grey: the figures span every month in the data,
 * so they belong to neither year.
 */
import { formatValue, type NumberKind } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { stagger } from "./motion";
import { Empty } from "./surface";

export interface SoloRow {
  label: string;
  value: number | null;
  /** One more line for the hover readout: "214 job posts name both". */
  detail?: string;
}

interface SoloRowsProps {
  rows: SoloRow[];
  kind: NumberKind;
  /** What a value is, for the hover readout: "of job posts". */
  unit: string;
  /** The value of a full-width bar. Left out, it is the largest value in the rows. */
  top?: number;
  tone?: "now" | "plain";
  /** "wide" when the names are short sentences and not single words. */
  labels?: "narrow" | "wide";
  /** Shown when there are no rows. */
  empty?: string;
  /** True draws a faint full-width track behind each bar, so a small share of a fixed whole (3% of 100%) reads as small and not as a stray dot. */
  track?: boolean;
}

const LABELS = {
  narrow: "grid-cols-[minmax(0,6.5rem)_1fr_auto] sm:grid-cols-[minmax(0,10rem)_1fr_auto]",
  wide: "grid-cols-[minmax(0,10rem)_1fr_auto] sm:grid-cols-[minmax(0,15.5rem)_1fr_auto]",
};

export function SoloRows({ rows, kind, unit, top, tone = "now", labels = "narrow", empty = "Not enough job posts here. Try a wider role or work mode.", track = false }: SoloRowsProps) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  const scale = top ?? Math.max(0, ...rows.map((row) => row.value ?? 0));
  return (
    <ul className="flex flex-col">
      {rows.map((row, position) => (
        <li
          key={row.label}
          className={`-mx-2 grid items-center gap-x-3 rounded-xl px-2 py-1.5 data-[active]:bg-well ${LABELS[labels]}`}
          data-tip={tip({ title: row.label, rows: [{ mark: tone === "now" ? "solid" : undefined, label: unit, value: formatValue(row.value, kind) }], note: row.detail })}
        >
          {/* A name too long for its column is cut with "…" from `sm` up, where the pointer shows the whole of it. A phone has no hover, so there it takes a second line. */}
          <span className={`text-[13px] leading-tight text-ink ${labels === "narrow" ? "break-words sm:truncate" : ""}`}>{row.label}</span>
          <span className={`block ${track ? "rounded-r-mark bg-well" : ""}`}>
            <span className={`draw-right block h-2.5 rounded-r-mark ${tone === "now" ? "bg-accent" : "bg-ink-3"}`} style={{ width: `${scale > 0 ? Math.min(100, ((row.value ?? 0) / scale) * 100) : 0}%`, minWidth: row.value ? 2 : 0, ...stagger(position, 8) }} />
          </span>
          <span className="num min-w-10 text-right text-[13px] font-medium text-ink">{formatValue(row.value, kind)}</span>
        </li>
      ))}
    </ul>
  );
}
