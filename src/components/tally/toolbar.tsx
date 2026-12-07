/**
 * The bar above the charts, as wide as the page: the key of the two years on
 * the left, the filters on the right. It floats at the top of the window while
 * the page scrolls.
 *
 * Every filter option is a plain link to the page for that choice, so each
 * choice is an address that can be shared and the bar works without
 * JavaScript. A menu is a <details> element; MenuShell adds closing it after a
 * choice, on a click outside and on Escape.
 *
 * A page that works in the browser (the skill gap) has no page per choice, so
 * it uses tally/select.tsx for its filters.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { MenuShell } from "@/components/site/menu-shell";

interface ToolbarProps {
  /** What sits on the left: the key of the two years. */
  lead?: ReactNode;
  /** The filters, pushed to the right. */
  children?: ReactNode;
}

export function Toolbar({ lead, children }: ToolbarProps) {
  return (
    <div className="relative z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-[26px] border border-line bg-sheet/90 py-1.5 pr-1.5 pl-4 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.25)] backdrop-blur sm:sticky sm:top-3 sm:rounded-full">
      <div className="flex min-h-8 items-center">{lead}</div>
      {children && <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">{children}</div>}
    </div>
  );
}

interface FilterMenuProps {
  name: string;
  value: string;
  options: { value: string; label: string; href: string }[];
}

/** The pill that opens a menu: the name of the filter and the choice that is on. */
function MenuFace({ name, label, changed }: { name: string; label?: string; changed: boolean }) {
  return (
    <summary
      className={`press flex items-center gap-2 rounded-full border py-1.5 pr-3 pl-3.5 text-[13px] select-none ${changed ? "border-ink bg-sheet text-ink" : "border-transparent bg-well text-ink hover:border-line"}`}
      aria-label={`${name}: ${label}`}
    >
      {changed && <span className="size-1.5 rounded-full bg-accent" aria-hidden />}
      <span className="text-ink-2">{name}</span>
      <span className="font-medium">{label}</span>
      <svg viewBox="0 0 12 12" className="size-3 text-ink-2 transition-transform group-open:rotate-180" aria-hidden>
        <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </summary>
  );
}

/*
 * On a phone the list is as wide as the bar, under the row of its button: a
 * list as wide as on a desk, hung from a button in the middle of the bar, runs
 * off the right edge and makes the page slide sideways. It also shows every
 * option there, so there is no small box to scroll inside the page. From `sm`
 * up it hangs from the right edge of its own button, 16rem wide, and scrolls
 * when it is long, because the bar stays at the top of the window.
 */
const MENU_LIST = "menu absolute right-0 left-0 z-30 mt-2 origin-top overflow-auto overscroll-contain rounded-well border border-line bg-sheet p-1.5 shadow-float sm:left-auto sm:max-h-80 sm:w-64 sm:origin-top-right";
const menuOption = (on: boolean) => `flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[13px] text-ink hover:bg-well ${on ? "font-medium" : ""}`;
const OnDot = () => <span className="size-1.5 rounded-full bg-accent" aria-hidden />;

/** One filter as a pill that opens a list. A filter that is switched on has a dark edge and an orange dot. */
export function FilterMenu({ name, value, options }: FilterMenuProps) {
  const current = options.find((option) => option.value === value);
  return (
    <MenuShell className="group sm:relative">
      <MenuFace name={name} label={current?.label} changed={value !== "all"} />
      <ul className={MENU_LIST}>
        {options.map((option) => (
          <li key={option.value}>
            <Link href={option.href} scroll={false} aria-current={option.value === value ? "true" : undefined} className={menuOption(option.value === value)}>
              {option.label}
              {option.value === value && <OnDot />}
            </Link>
          </li>
        ))}
      </ul>
    </MenuShell>
  );
}
