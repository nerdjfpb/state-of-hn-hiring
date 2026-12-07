/**
 * The three surfaces of the Tally system.
 *
 *   Sheet   a white card that lies flat on the paper. Most content sits on one.
 *   Night   the inverse card. One per page, for the summary a reader should not miss.
 *   Well    a hole in a card where the paper shows through: a panel inside a card.
 *
 * Two small things built from them: Empty (a chart with nothing to draw) and
 * StatTile (one number on its own sheet).
 *
 * Corners get smaller as things nest (sheet 28px, well 18px), so the shape of
 * a thing says how deep it sits.
 */
import type { ComponentProps, ReactNode } from "react";
import { Marked } from "./marked";

/** A surface is a <section>. It takes any attribute of one, so a card can mark itself (data-card) for the share button. */
interface SurfaceProps extends ComponentProps<"section"> {
  children: ReactNode;
}

export function Sheet({ className = "", children, ...rest }: SurfaceProps) {
  return (
    <section {...rest} className={`rounded-sheet border border-line bg-sheet p-5 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Night({ className = "", children, ...rest }: SurfaceProps) {
  return (
    <section {...rest} className={`night rounded-sheet p-5 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Well({ className = "", children }: SurfaceProps) {
  return <div className={`rounded-well bg-well p-3 ${className}`}>{children}</div>;
}

/** What a card shows when its filters leave nothing to draw. It says what to do next. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-well bg-well p-4 text-[13px] leading-relaxed text-ink-2">{children}</p>;
}

interface CardHeadProps {
  title: string;
  /** One short line under the title: what is counted. */
  line?: string;
  /** Controls on the right: a view switch, a key. */
  children?: ReactNode;
}

/** The top of a card: its title, one line, and its controls. */
export function CardHead({ title, line, children }: CardHeadProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-32">
        <h3 className="font-display text-[19px] leading-tight font-head tracking-title text-balance text-ink">{title}</h3>
        {line && (
          <p className="mt-1 text-[13px] leading-snug text-ink-2">
            <Marked text={line} />
          </p>
        )}
      </div>
      {children}
    </header>
  );
}

interface FigureProps {
  value: string;
  /** Size of the number: "xl" for the one figure a card is about, "lg" inside a list. */
  size?: "xl" | "lg" | "md";
  /** A chip beside the number, usually the change against last year. */
  children?: ReactNode;
  /** What the number is, in small print under it. */
  caption?: string;
}

const FIGURE_SIZES = { xl: "text-[56px]", lg: "text-[40px]", md: "text-[28px]" };

/** One big number with its change and a line saying what it is. */
export function Figure({ value, size = "xl", children, caption }: FigureProps) {
  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-2.5 gap-y-1">
        <span className={`figure text-ink ${FIGURE_SIZES[size]}`}>{value}</span>
        {children && <span className="pb-1">{children}</span>}
      </div>
      {caption && (
        <p className="mt-2 text-[13px] leading-snug text-ink-2">
          <Marked text={caption} />
        </p>
      )}
    </div>
  );
}

interface StatTileProps {
  label: string;
  value: string;
  /** One line of small print under the number. */
  sub?: string;
  className?: string;
}

/** One number on its own sheet, for a page whose facts are not a comparison of two years. */
export function StatTile({ label, value, sub, className = "" }: StatTileProps) {
  return (
    <Sheet className={className}>
      <p className="text-[13px] leading-snug text-ink-2">{label}</p>
      <div className="figure mt-3 text-[40px] text-ink">{value}</div>
      {sub && <p className="mt-2 text-[13px] leading-snug text-ink-2">{sub}</p>}
    </Sheet>
  );
}
