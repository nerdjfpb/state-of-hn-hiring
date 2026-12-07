/**
 * What the keys do in a select (select.tsx), as two plain functions, so they
 * can be tested without a browser.
 *
 * A select has a "mark": the option the keyboard is on. It is not the choice
 * until Enter or Space is pressed.
 */

/** How far Page Up and Page Down move the mark. */
const PAGE = 10;

/**
 * Where the mark goes for a key that moves it, or null for any other key.
 * The mark stops at the first and the last option: it does not wrap round, so
 * holding an arrow down ends at the end of the list.
 */
export function moveMark(key: string, mark: number, count: number): number | null {
  if (count === 0) return null;
  const within = (index: number) => Math.min(count - 1, Math.max(0, index));
  if (key === "ArrowDown") return within(mark + 1);
  if (key === "ArrowUp") return within(mark - 1);
  if (key === "PageDown") return within(mark + PAGE);
  if (key === "PageUp") return within(mark - PAGE);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/**
 * The option the typed letters lead to, or null when none starts with them.
 * Capital letters do not matter.
 *
 * One letter looks on from the option after the mark and wraps round, so
 * pressing "r" again and again walks through Rust, React, Redis. Two letters
 * or more ("re") start at the mark itself, so the option the first letter
 * found is kept while it still fits.
 */
export function matchTyped(labels: string[], typed: string, mark: number): number | null {
  const wanted = typed.toLowerCase();
  if (!wanted || labels.length === 0) return null;
  const start = wanted.length === 1 ? mark + 1 : mark;
  for (let step = 0; step < labels.length; step++) {
    const index = (((start + step) % labels.length) + labels.length) % labels.length;
    if (labels[index].toLowerCase().startsWith(wanted)) return index;
  }
  return null;
}
