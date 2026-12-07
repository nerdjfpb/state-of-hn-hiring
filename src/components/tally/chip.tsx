/**
 * The small labelled shapes of the Tally system: the mark of a year, the key
 * that says which year is which, and a change against last year.
 */
import { formatValue } from "@/components/charts/format";

/** The mark of a year: this year is solid, last year is hatched. */
export function Mark({ year, className = "size-3" }: { year: "now" | "before"; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-[3px] ${year === "now" ? "bg-accent" : "hatch"} ${className}`} />;
}

/** The legend of every two-year chart. */
export function YearKey({ now, before, className = "" }: { now: string; before: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 text-[13px] text-ink ${className}`}>
      <span className="inline-flex items-center gap-1.5">
        <Mark year="now" />
        {now}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Mark year="before" />
        {before}
      </span>
    </span>
  );
}

export type Tone = "good" | "bad" | "plain";

const TONES: Record<Tone, string> = {
  good: "bg-good-soft text-good-ink",
  bad: "bg-bad-soft text-bad-ink",
  // A tint of the text colour, so it shows on a sheet, in a well and on the inverse card alike.
  plain: "bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] text-ink",
};

/**
 * Green or red only where a direction is good or bad for someone looking for
 * work. `upIsGood` left out means the direction is neither, and the chip is plain.
 */
export function toneOf(change: number | null, upIsGood?: boolean): Tone {
  if (change === null || upIsGood === undefined || Math.abs(change) < 0.05) return "plain";
  return change > 0 === upIsGood ? "good" : "bad";
}

interface DeltaProps {
  /** The change: in percent ("percent") or in percentage points ("points"). */
  value: number | null;
  kind: "percent" | "points";
  tone?: Tone;
  /** What the change is against, for screen readers: "2025". */
  against?: string;
}

/** A change as a small pill: an arrow and a number. The arrow carries the direction, so colour never has to. */
export function Delta({ value, kind, tone = "plain", against }: DeltaProps) {
  if (value === null) return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs ${TONES.plain}`}>no {against ?? "earlier"} figure</span>;
  const flat = Math.abs(value) < 0.05;
  const amount = kind === "percent" ? formatValue(Math.abs(value), "percent") : `${Math.abs(value).toFixed(1)} pts`;
  const direction = flat ? "no change" : value > 0 ? "up" : "down";
  return (
    <span className={`num inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`} aria-label={`${direction}${flat ? "" : ` ${amount}`}${against ? ` against ${against}` : ""}`}>
      {!flat && (
        <svg viewBox="0 0 8 8" className={`size-2 ${value < 0 ? "rotate-180" : ""}`} aria-hidden>
          <path d="M4 1 7.5 7h-7z" fill="currentColor" />
        </svg>
      )}
      <span aria-hidden>{flat ? "no change" : amount}</span>
    </span>
  );
}
