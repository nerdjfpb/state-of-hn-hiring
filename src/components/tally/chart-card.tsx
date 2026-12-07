/**
 * A card with a chart in it.
 *
 * It holds a title, one line saying what is counted, the chart, and one small
 * button: share, which makes a picture of the card (share.tsx). A card that
 * is a tool to press, like the skill gap map, leaves the button out.
 *
 * A card explains nothing else. It has no table view, no query and no "how to
 * read this" note: the numbers a reader needs are printed on the chart, and the
 * hover readout (or the arrow keys) gives the rest. How each number is worked
 * out is written beside its query in db/metrics/ in the repository.
 *
 * The card stands still when the page opens; its chart draws itself, the first
 * time the card is on screen (motion-layer.tsx).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { ChartHover } from "@/components/charts/hover";
import { CARD_COPY } from "@/lib/dashboard/copy";
import { plain } from "@/lib/dashboard/emphasis";
import type { MetricId } from "@/lib/metrics/files";
import type { Metric } from "@/lib/metrics/metric";
import { ShareButton } from "./share";
import { CardHead, Sheet } from "./surface";

interface ChartCardProps {
  metric: Pick<Metric, "id" | "title">;
  /** The title. Left out, the card uses the short title of its metric. */
  title?: string;
  /** One line under the title, at most 12 words: what is counted. */
  line?: string;
  /** The big number of the card. */
  figure?: ReactNode;
  /** A footnote under the chart, for what a reader must know now: the chart ignores an active filter. */
  note?: string;
  /** A link to the page with more on the same subject. */
  more?: { href: string; label: string };
  /** False leaves the share button out: for a card that is a tool to press, not a chart to send. */
  share?: boolean;
  className?: string;
  children: ReactNode;
}

export function ChartCard({ metric, title, line, figure, note, more, share = true, className = "", children }: ChartCardProps) {
  const copy = CARD_COPY[metric.id as MetricId];
  const heading = title ?? copy?.title ?? metric.title;
  return (
    <Sheet className={`flex flex-col ${className}`} data-card data-reveal>
      <CardHead title={heading} line={line ?? copy?.line}>
        {share && <ShareButton title={plain(heading)} />}
      </CardHead>

      {figure && <div className="mt-5">{figure}</div>}

      <div className="mt-5 flex-1">
        <ChartHover label={plain(heading)} className="h-full">
          {children}
        </ChartHover>
      </div>

      {/* A link cannot be followed from a picture, so the share picture leaves it out (and the whole row, when the row holds nothing else). */}
      {(note || more) && (
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-xs text-ink-2" data-share-skip={note ? undefined : true}>
          {note ? <p className="max-w-3xl">{note}</p> : <span />}
          {more && (
            <Link href={more.href} data-share-skip className="whitespace-nowrap text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent">
              {more.label} <span aria-hidden>→</span>
            </Link>
          )}
        </div>
      )}
    </Sheet>
  );
}
