/**
 * A choice that a press switches on or off: one technology of a stack.
 *
 * On, the pill is filled with the ink colour, like the page that is on in the
 * top bar. Its width is the same on and off, so a row of pills does not move
 * when one is pressed.
 *
 * A pill can carry a small figure after its name (`aside`): what pressing it
 * would add. `mark` puts an orange edge on the one pill worth pressing first.
 * `quiet` is for a list whose picked pills are shown again elsewhere (as
 * chips): on, such a pill steps back to an outline, so the chips stay the
 * one dark row.
 *
 * PillFigure is that figure: what the pill would add, or a check mark once it
 * is picked. It is as wide either way.
 *
 * A Chip is a thing already picked: its name and a cross. A press takes it out.
 */
import type { ComponentProps, ReactNode } from "react";

interface PillProps extends Omit<ComponentProps<"button">, "children" | "type"> {
  label: string;
  on: boolean;
  /** A small figure after the name. Give it a fixed width, so the pill is as wide on as off. */
  aside?: ReactNode;
  /** The pill to press first: an orange edge. */
  mark?: boolean;
  /** On, the pill is an outline and not filled. */
  quiet?: boolean;
}

export function Pill({ label, on, aside, mark = false, quiet = false, className = "", ...rest }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...rest}
      className={`press inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] leading-none whitespace-nowrap transition-colors duration-150 select-none ${
        on ? (quiet ? "border-line bg-sheet text-ink-2" : "border-ink bg-ink text-sheet") : mark ? "border-accent bg-well text-ink" : "border-transparent bg-well text-ink hover:border-line"
      } ${className}`}
    >
      {label}
      {aside}
    </button>
  );
}

/** The figure after a pill's name: `children` while the pill is off, a check mark once it is on. */
export function PillFigure({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span className={`num inline-flex min-w-[2.1rem] justify-end text-xs ${on ? "" : "text-ink-2"}`} aria-hidden={on}>
      {on ? (
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
          <path d="M2.5 6.4 5 8.8 9.6 3.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        children
      )}
    </span>
  );
}

export function Chip({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${label}`}
      title="Remove"
      className="press group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-ink bg-ink py-1.5 pr-2 pl-3 text-[13px] leading-none whitespace-nowrap text-sheet select-none"
    >
      {label}
      <svg viewBox="0 0 12 12" className="size-3 opacity-60 transition-opacity duration-150 group-hover:opacity-100" aria-hidden>
        <path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}
