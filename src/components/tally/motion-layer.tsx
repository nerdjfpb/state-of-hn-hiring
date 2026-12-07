"use client";

/**
 * Holds back the drawing of a chart until its card scrolls into view.
 *
 * A chart draws itself with CSS when it is added to the page (the .draw-*
 * rules in tally.css), so the drawing needs no JavaScript. That would waste it
 * on a card below the fold: it would draw where nobody is looking. This marks
 * those cards as waiting (data-await), and takes the mark away the first time
 * a card is on screen. Taking it away starts the drawing.
 *
 * A card that is on screen when the page opens is never marked, so nothing
 * flashes. With "reduce motion" on, or without JavaScript, nothing waits.
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function MotionLayer() {
  const path = usePathname();

  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.removeAttribute("data-await");
          seen.unobserve(entry.target);
        }
      },
      // A card counts as seen when a good strip of it is above the bottom edge of the window.
      { rootMargin: "0px 0px -8% 0px", threshold: 0.1 },
    );
    for (const card of cards) {
      if (card.getBoundingClientRect().top < window.innerHeight) continue;
      card.setAttribute("data-await", "");
      seen.observe(card);
    }
    return () => {
      seen.disconnect();
      for (const card of cards) card.removeAttribute("data-await");
    };
  }, [path]);

  return null;
}
