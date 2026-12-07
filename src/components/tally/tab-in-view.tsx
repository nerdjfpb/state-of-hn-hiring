"use client";

/**
 * Keeps the active tab on screen.
 *
 * On a phone or a tablet the row of tabs is wider than the screen and scrolls
 * sideways. Without this, a reader who opens the last tab sees the first six
 * and no sign of the page they are on. So when a page opens, and its tab is
 * not fully in view, the row is moved to put that tab in the middle.
 *
 * It moves the row only, never the page, and it does not animate: the reader
 * did not ask for motion, they asked for a page. A tab that is already in
 * view stays where it is, so the row does not shift under a finger.
 */
import { useEffect, useRef } from "react";

export function TabInView({ active }: { active: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = marker.current?.closest("nav");
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !tab) return;
    const [outer, inner] = [row.getBoundingClientRect(), tab.getBoundingClientRect()];
    if (inner.left >= outer.left && inner.right <= outer.right) return;
    row.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
  }, [active]);
  return <span ref={marker} hidden />;
}
