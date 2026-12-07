"use client";

/**
 * The hover layer shared by every chart.
 *
 * A chart is drawn on the server as plain HTML or SVG. Each mark that can be
 * read carries its values in a `data-tip` attribute. This small component
 * wraps the chart, finds the mark under the pointer and shows its values. The
 * left and right arrow keys step through the marks, so the keyboard gets the
 * same readout as the mouse.
 *
 * On a phone a touch on a mark shows its values, and they stay when the finger
 * lifts: a finger has no hover, and it covers what it points at. A touch
 * outside the chart, or on an empty part of it, takes the readout away.
 *
 * It is the only part of a chart that runs in the browser.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { TipData } from "./tip";

interface Shown {
  data: TipData;
  left: number;
  top: number;
  flip: boolean; // drawn to the left of the pointer, near the right edge
}

/** The room a readout needs beside the pointer: its widest (max-w-64) and the gap between the two, in pixels. */
const TIP_ROOM = 268;

export function ChartHover({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const active = useRef<Element | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  // When the readout was last taken away. Coming back within a moment, it is shown with no fade.
  const hidden = useRef(0);
  const [instant, setInstant] = useState(false);

  function show(mark: Element | null, pointer?: { x: number; y: number }) {
    const box = frame.current?.getBoundingClientRect();
    const text = mark?.getAttribute("data-tip");
    active.current?.removeAttribute("data-active");
    active.current = null;
    if (!mark || !box || !text) {
      if (active.current === null && shown) hidden.current = performance.now();
      return setShown(null);
    }
    if (!shown) setInstant(performance.now() - hidden.current < 400);
    mark.setAttribute("data-active", "");
    active.current = mark;
    const at = mark.getBoundingClientRect();
    const left = (pointer?.x ?? at.left + at.width / 2) - box.left;
    const top = (pointer?.y ?? at.top + Math.min(at.height / 2, 24)) - box.top;
    // Near the right edge the readout is drawn to the left of the pointer. In a chart too narrow to hold it on the right (a phone), "near" starts at the middle: the readout then never leaves the window, so the page never slides sideways.
    const room = box.width - left;
    setShown({ data: JSON.parse(text) as TipData, left, top, flip: left > box.width * 0.6 || (room < TIP_ROOM && left > room) });
  }

  // A touch or a click outside the chart takes the readout away. A mouse has left the chart by then; a finger has not (see onPointerLeave below).
  useEffect(() => {
    if (!shown) return;
    function onPointerDown(event: Event) {
      if (frame.current?.contains(event.target as Node)) return;
      active.current?.removeAttribute("data-active");
      active.current = null;
      hidden.current = performance.now();
      setShown(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [shown]);

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const mark = (event.target as Element).closest("[data-tip]");
    show(mark, { x: event.clientX, y: event.clientY });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Keys pressed inside a control in the chart (a select, a link) belong to that control.
    if (event.target !== event.currentTarget) return;
    if (event.key === "Escape") return show(null);
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    // A chart can be drawn in two sizes with one hidden; a hidden mark has no box.
    const marks = [...(frame.current?.querySelectorAll("[data-tip]") ?? [])].filter((mark) => mark.getClientRects().length > 0);
    if (marks.length === 0) return;
    event.preventDefault();
    const current = active.current ? marks.indexOf(active.current) : -1;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = current === -1 ? (step === 1 ? 0 : marks.length - 1) : (current + step + marks.length) % marks.length;
    show(marks[next]);
  }

  return (
    <div
      ref={frame}
      className={`relative outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent ${className}`}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Press the left and right arrow keys to read the values.`}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerMove}
      // A finger "leaves" the chart the moment it lifts. The readout stays then, so it can be read.
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch") show(null);
      }}
      onKeyDown={onKeyDown}
      onBlur={() => show(null)}
    >
      {children}
      {shown && (
        <div
          role="status"
          className="chart-tip pointer-events-none absolute z-20 max-w-64 min-w-36 origin-left px-3 py-2 text-xs"
          data-instant={instant ? "" : undefined}
          style={{ left: shown.left, top: shown.top, transform: `translate(${shown.flip ? "calc(-100% - 12px)" : "12px"}, -50%)` }}
        >
          <div className="mb-1 text-ink-2">{shown.data.title}</div>
          {shown.data.rows.map((row, position) => (
            <div key={position} className="flex items-center gap-2 py-0.5">
              {row.slot !== undefined && <span className="h-0.5 w-3 shrink-0" style={{ background: `var(--series-${row.slot})` }} />}
              {row.mark && <span className={`size-2.5 shrink-0 rounded-[3px] ${row.mark === "solid" ? "bg-accent" : "hatch"}`} />}
              <span className="num font-medium text-ink">{row.value}</span>
              <span className="text-ink-2">{row.label}</span>
            </div>
          ))}
          {shown.data.note && <div className="mt-1 text-ink-2">{shown.data.note}</div>}
        </div>
      )}
    </div>
  );
}
