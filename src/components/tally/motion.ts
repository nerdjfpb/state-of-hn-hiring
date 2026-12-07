/**
 * When each mark of a chart starts to draw.
 *
 * The marks of a chart do not start together and do not start at even gaps:
 * the gaps shrink as the group goes on, so a row of bars rises as one wave and
 * not as a metronome. The whole group has started within `spread`
 * milliseconds. The drawing itself is CSS (the .draw-* rules in tally.css);
 * this only sets the delay each mark reads, on the mark itself.
 */
import type { CSSProperties } from "react";

/** The delay of mark number `position` out of `count`, in milliseconds. */
export function delayOf(position: number, count: number, spread = 240): number {
  const along = count > 1 ? Math.min(position, count - 1) / (count - 1) : 0;
  return Math.round(spread * (1 - (1 - along) ** 2));
}

/** A delay as the style a mark carries: wait(120) is { "--d": "120ms" }. */
export const wait = (milliseconds: number): CSSProperties => ({ "--d": `${milliseconds}ms` }) as CSSProperties;

/** The style of mark number `position` out of `count`. A long list staggers its first `count` rows; the rest arrive with the last of them. */
export const stagger = (position: number, count: number, spread?: number): CSSProperties => wait(delayOf(position, count, spread));
