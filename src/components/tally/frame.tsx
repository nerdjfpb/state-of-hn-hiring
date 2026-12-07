/**
 * The frame of a page in the Tally look: the top bar, the page itself and the
 * footer. `class="tally"` on the outer element switches the design system on
 * for everything inside, and the class from `font.ts` beside it brings the
 * typeface.
 *
 * The top bar holds the areas of the site in one dark pill. Under it, on a
 * chart page, is a row of tabs: the overview, the chart pages by topic, the
 * companies and, last, the fun facts.
 * The footer is footer.tsx.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { REPOSITORY, SITE_PAGES } from "@/components/site/pages";
import { OVERVIEW, sectionHref, SECTIONS, type Filters } from "@/lib/dashboard/filters";
import { allo } from "./font";
import { Footer } from "./footer";
import { Logo } from "./logo";
import { MotionLayer } from "./motion-layer";
import { TabInView } from "./tab-in-view";

// The headline of a page has its own file, so a page that runs in the browser can use it without this frame.
export { PageHead } from "./page-head";

/** A page keeps the active role and work mode when it links to the overview. The overview has no time range. */
const overviewHref = (filters?: Filters) => sectionHref(OVERVIEW.id, filters && { ...filters, period: "all" });

/** The chart pages, in the order of the tabs. */
const TOPICS = [OVERVIEW, ...SECTIONS].map((section) => ({ id: section.id, label: section.label }));
const COMPANIES = "companies";
/** The last tab: facts that fit no topic. It takes no filters (components/sections/facts.tsx). */
const FACTS = "fun-facts";

interface FrameProps {
  /** The page being shown: a chart page ("overview", "pay", "companies", "fun-facts"), "skill-gap", "how-it-was-built", or "" for none. */
  active: string;
  /** The filters in use, so a link to another page keeps them. */
  filters?: Filters;
  children: ReactNode;
}

export function Frame({ active, filters, children }: FrameProps) {
  const onDashboard = active === COMPANIES || active === FACTS || TOPICS.some((topic) => topic.id === active);

  return (
    <div className={`tally ${allo.variable} flex min-h-full flex-1 flex-col`}>
      <MotionLayer />
      <header className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pt-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-display text-[18px] font-semibold tracking-title text-ink">
          <Logo />
          Who is hiring?
        </Link>

        <nav aria-label="Site" className="order-3 -mx-1 w-full overflow-x-auto px-1 [scrollbar-width:none] md:order-none md:w-auto">
          <ul className="night inline-flex items-center gap-0.5 rounded-full p-1 text-[13px] whitespace-nowrap">
            {SITE_PAGES.map((page) => (
              <li key={page.id}>
                {page.href ? (
                  <Link
                    href={page.id === "dashboard" ? overviewHref(filters) : page.href}
                    aria-current={(page.id === "dashboard" ? active === OVERVIEW.id : active === page.id) ? "page" : undefined}
                    data-on={(page.id === "dashboard" ? onDashboard : active === page.id) ? "" : undefined}
                    className="press block rounded-full px-4 py-1.5 font-medium text-on-night transition-colors duration-150 hover:bg-well data-[on]:bg-on-night data-[on]:text-night"
                  >
                    {page.label}
                  </Link>
                ) : (
                  <span className="block px-3.5 py-1.5 text-on-night-2" aria-disabled="true">
                    {page.label} <span className="ml-0.5 rounded-full bg-well px-1.5 py-0.5 text-[10px]">soon</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {/* GitHub's mark alone, in a round button as tall as the menu: no word and no arrow. Its name is in the label (for a screen reader) and in the tooltip. GitHub's rules for its mark (brand.github.com): fine as a button that links to your project, not changed, and only black or white. So it is pure black, and pure white on the dark page, not the page's own ink. */}
        <a href={REPOSITORY} rel="noreferrer" aria-label="Source on GitHub" title="Source on GitHub" className="press flex size-10 items-center justify-center rounded-full border border-line bg-sheet text-ink transition-colors duration-150 hover:border-ink">
          <svg viewBox="0 0 16 16" className="size-[18px] text-black dark:text-white" fill="currentColor" aria-hidden>
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
        </a>
      </header>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-6 pb-20 sm:px-6 md:pb-28">
        {onDashboard && <TopicTabs active={active} filters={filters} />}
        <div className={onDashboard ? "pt-8" : "pt-4"}>{children}</div>
      </main>

      <Footer dashboardHref={overviewHref(filters)} />
    </div>
  );
}

/**
 * The chart pages as a row of tabs. A tab keeps the active role and work mode,
 * so a reader can look at "backend, remote" on every page without picking it
 * again. The companies page and the fun facts take no filters.
 */
export function TopicTabs({ active, filters }: { active: string; filters?: Filters }) {
  const tabs = [...TOPICS.map((topic) => ({ ...topic, href: sectionHref(topic.id, filters && { ...filters, period: "all" }) })), { id: COMPANIES, label: "Companies", href: "/companies" }, { id: FACTS, label: "Fun facts", href: "/fun-facts" }];
  return (
    <nav aria-label="Charts by topic" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-1 sm:px-1">
      {/* On a narrow screen the row scrolls sideways: this brings the tab of the open page into view. */}
      <TabInView active={active} />
      <ul className="inline-flex items-center gap-1 text-sm whitespace-nowrap">
        {tabs.map((tab) => (
          <li key={tab.id}>
            <Link
              href={tab.href}
              aria-current={tab.id === active ? "page" : undefined}
              className={`press block rounded-full border px-3.5 py-1.5 transition-colors duration-150 ${tab.id === active ? "border-line bg-sheet font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
