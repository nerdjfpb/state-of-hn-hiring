"use client";

/**
 * The <details> element of a filter menu, with the three things a plain
 * <details> does not do by itself: close after a choice (a link or a button),
 * close on a click outside, close on Escape. Without JavaScript the menu still opens and its
 * links still work.
 */
import { useEffect, useRef, type ReactNode } from "react";

export function MenuShell({ className, children }: { className?: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && menu.current?.open) menu.current.open = false;
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details
      ref={menu}
      name="filter-menu"
      className={className}
      onClick={(event) => {
        if ((event.target as Element).closest("a, button") && menu.current) menu.current.open = false;
      }}
    >
      {children}
    </details>
  );
}
