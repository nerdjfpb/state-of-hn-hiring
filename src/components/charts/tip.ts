/**
 * What a chart mark says when it is hovered or reached with the arrow keys.
 * The mark carries it as text in a `data-tip` attribute; hover.tsx reads it.
 * This file has no browser code, so charts drawn on the server can use it.
 */
export interface TipRow {
  slot?: number; // the series colour, 1 to 8
  mark?: "solid" | "hatch"; // in a two-year chart: this year is solid, last year is hatched
  label: string;
  value: string;
}

export interface TipData {
  title: string;
  rows: TipRow[];
  note?: string;
}

/** The text for a mark's `data-tip` attribute. */
export function tip(data: TipData): string {
  return JSON.stringify(data);
}
