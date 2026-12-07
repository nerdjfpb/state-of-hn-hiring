/**
 * The headline of a page: a short line above it (the filters that are on), the
 * finding as a sentence, and one or two sentences under it.
 *
 * It is in its own file, apart from the frame, because the frame reads the
 * saved metric files and this does not. A page that runs in the browser (the
 * skill gap) can draw its headline with it.
 */
import type { CSSProperties } from "react";
import { Marked } from "./marked";

interface PageHeadProps {
  /** The headline of the page. On a chart page it is the finding, as a sentence, with its key figure in braces: "Hiring fell {20%} in 2026". */
  title: string;
  /** One or two sentences under it. Words in braces are drawn darker. */
  line: string;
  /** A short line above the headline: the filters that are switched on. */
  kicker?: string;
}

/** The headline leads: it rises the furthest. The line under it follows a beat later and travels less. */
const RISE_LEAD = { "--rise": "12px" } as CSSProperties;
const RISE_SUPPORT = { "--rise": "8px", "--d": "90ms" } as CSSProperties;

export function PageHead({ title, line, kicker }: PageHeadProps) {
  return (
    <div className="mb-7">
      {kicker && (
        <p className="draw-fade mb-3 flex items-center gap-2 text-[13px] font-medium text-ink">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          {kicker}
        </p>
      )}
      <h1 className="enter max-w-[24ch] font-display text-[40px] leading-[1.04] font-head tracking-head text-balance text-ink sm:text-[64px]" style={RISE_LEAD}>
        <Marked text={title} as="headline" />
      </h1>
      <p className="enter mt-4 max-w-[62ch] text-[15px] leading-normal text-ink-2 sm:text-base" style={RISE_SUPPORT}>
        <Marked text={line} />
      </p>
    </div>
  );
}
