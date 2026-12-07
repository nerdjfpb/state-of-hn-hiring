/**
 * The year in a few numbers, on the inverse card of a page (the Night).
 *
 * Each row is one figure: its name, this year's value large, the change
 * against last year, and the two bars. A count or an amount changes in
 * percent; a share changes in percentage points.
 */
import { formatValue, type NumberKind } from "@/components/charts/format";
import { changePercent, payChange, pointsBetween, type YearFigure, type YearPair } from "@/lib/dashboard/figures";
import { Delta, toneOf } from "./chip";
import { PairBar } from "./pair-bars";
import { delayOf } from "./motion";
import { ShareButton } from "./share";
import { plain } from "@/lib/dashboard/emphasis";
import { CardHead, Night } from "./surface";

export interface LedgerRow extends YearFigure {
  label: string;
  kind: NumberKind;
  /** How the change is stated. Left out, it is in percent. */
  change?: "percent" | "points";
  /** Whether more is good news for someone looking for work. Left out, the change has no colour. */
  upIsGood?: boolean;
}

interface LedgerProps {
  years: YearPair;
  /** Left out, the title is "2026 against 2025". */
  title?: string;
  line?: string;
  rows: LedgerRow[];
  /** "shared" draws every row's bars on one scale, for rows that are all shares of the same kind: 12.6% then looks larger than 7.3%. Left out, each row fills its own width. */
  scale?: "own" | "shared";
  className?: string;
}

export function Ledger({ years, title, line, rows, scale = "own", className = "" }: LedgerProps) {
  const heading = title ?? `${years.now} against ${years.before}`;
  const shared = Math.max(0, ...rows.flatMap((row) => [row.now ?? 0, row.before ?? 0]));
  return (
    <Night className={`flex flex-col ${className}`} data-card data-reveal>
      <CardHead title={heading} line={line}>
        <ShareButton title={plain(heading)} />
      </CardHead>
      <ul className="mt-6 flex flex-1 flex-col justify-between gap-7">
        {rows.map((row, position) => {
          const kind = row.change ?? "percent";
          const change = row.now === null || row.before === null ? null : kind === "points" ? pointsBetween(row.now, row.before) : row.kind === "usd" ? payChange(row.now, row.before) : changePercent(row.now, row.before);
          return (
            <li key={row.label}>
              <div className="flex items-center justify-between gap-2 text-[13px] text-ink-2">
                {row.label}
                <Delta value={change} kind={kind} tone={toneOf(change, row.upIsGood)} against={years.before} />
              </div>
              <div className="figure mt-2 mb-3 text-[44px] text-ink">{formatValue(row.now, row.kind)}</div>
              <PairBar years={years} now={row.now} before={row.before} top={scale === "shared" ? shared : Math.max(row.now ?? 0, row.before ?? 0)} kind={row.kind} label={row.label} nowLabel={false} delay={delayOf(position, rows.length, 160)} />
            </li>
          );
        })}
      </ul>
    </Night>
  );
}
