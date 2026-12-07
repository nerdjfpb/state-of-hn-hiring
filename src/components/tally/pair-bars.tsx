/**
 * One figure for two years as two bars: this year solid, last year hatched,
 * each with its number at the end of the row.
 *
 * `PairRows` stacks several of them on one scale, for a list of categories.
 * A bar starts square at the left (the zero line) and is rounded at its end.
 */
import type { ReactNode } from "react";
import { formatValue, type NumberKind } from "@/components/charts/format";
import { tip } from "@/components/charts/tip";
import { delayOf, wait } from "./motion";
import type { YearFigure, YearPair } from "@/lib/dashboard/figures";

interface PairBarProps extends YearFigure {
  years: YearPair;
  /** The value of a full-width bar. */
  top: number;
  kind: NumberKind;
  /** The name of the row, for the hover readout. */
  label: string;
  /** "thick" for the few rows of a summary, "thin" inside a long list. */
  weight?: "thick" | "thin";
  /** False when this year's number is already printed large above the bars. */
  nowLabel?: boolean;
  /** When the bars start to draw, in milliseconds after the card is seen. */
  delay?: number;
}

const WEIGHTS = { thick: "h-3.5", thin: "h-2.5" };

function Bar({ value, top, className, delay }: { value: number | null; top: number; className: string; delay: number }) {
  return <div className={`rounded-r-mark ${className}`} style={{ width: `${top > 0 ? Math.max(0, Math.min(100, ((value ?? 0) / top) * 100)) : 0}%`, minWidth: value ? 2 : 0, ...wait(delay) }} />;
}

export function PairBar({ years, now, before, top, kind, label, weight = "thick", nowLabel = true, delay = 0 }: PairBarProps) {
  return (
    <div
      className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1"
      data-tip={tip({
        title: label,
        rows: [
          { mark: "solid", label: years.now, value: formatValue(now, kind) },
          { mark: "hatch", label: years.before, value: formatValue(before, kind) },
        ],
      })}
    >
      <Bar value={now} top={top} className={`draw-right bg-accent ${WEIGHTS[weight]}`} delay={delay + 80} />
      <span className="num text-right text-[13px] leading-none font-medium text-ink">{nowLabel ? formatValue(now, kind) : years.now}</span>
      <Bar value={before} top={top} className={`draw-fade hatch ${WEIGHTS[weight]}`} delay={delay} />
      <span className="num text-right text-[13px] leading-none text-ink-2">{nowLabel ? formatValue(before, kind) : `${formatValue(before, kind)} in ${years.before}`}</span>
    </div>
  );
}

export interface PairRow extends YearFigure {
  label: string;
  /** A chip at the right of the label, usually the change. */
  aside?: ReactNode;
}

interface PairRowsProps {
  years: YearPair;
  rows: PairRow[];
  kind: NumberKind;
  /** The value of a full-width bar. Left out, it is the largest value in the rows. */
  top?: number;
  weight?: "thick" | "thin";
}

export function PairRows({ years, rows, kind, top, weight = "thin" }: PairRowsProps) {
  const scale = top ?? Math.max(0, ...rows.flatMap((row) => [row.now ?? 0, row.before ?? 0]));
  return (
    <ul className="flex flex-col gap-1">
      {rows.map((row, position) => (
        <li key={row.label} className="-mx-2 rounded-xl px-2 py-2 has-[[data-active]]:bg-well">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px] leading-tight text-ink">
            <span>{row.label}</span>
            {row.aside}
          </div>
          <PairBar years={years} now={row.now} before={row.before} top={scale} kind={kind} label={row.label} weight={weight} delay={delayOf(position, Math.min(rows.length, 8))} />
        </li>
      ))}
    </ul>
  );
}
