/**
 * The shape every chart page shares, so the pages cannot drift apart:
 *
 *   the headline     the finding of the page, as a sentence worked out from the data
 *   the bar          the key of the two years on the left, the two filters on the right
 *   the cards        on a grid of twelve columns
 *
 * A page passes its headline and its cards. The filters are part of the path,
 * so picking one opens another ready-made page (see lib/dashboard/filters.ts).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { formatValue } from "@/components/charts/format";
import { YearKey } from "@/components/tally/chip";
import { Frame, PageHead } from "@/components/tally/frame";
import { FilterMenu, Toolbar } from "@/components/tally/toolbar";
import { DEFAULT_FILTERS, findSection, ROLE_FAMILY_LABELS, SCOPE_LABELS, SCOPES, sectionHref, type Filters } from "@/lib/dashboard/filters";
import { filterWords, yearPair, type YearPair } from "@/lib/dashboard/years";
import { ROLE_FAMILIES } from "@/lib/extraction/schema";

/** What every card of a chart page is given. `className` places it on the grid. */
export interface CardProps {
  filters: Filters;
  years: YearPair;
  className?: string;
}

export const count = (value: number | null) => formatValue(value, "count");
export const percent = (value: number | null) => formatValue(value, "percent");
export const usd = (value: number | null) => formatValue(value, "usd");

interface TopicPageProps {
  /** The id of the page: "overview", "pay". */
  section: string;
  filters: Filters;
  title: string;
  line: string;
  children: ReactNode;
}

export function TopicPage({ section, filters, title, line, children }: TopicPageProps) {
  const years = yearPair();
  const words = filterWords(filters);
  const to = (change: Partial<Filters>) => sectionHref(section, { ...filters, ...change, period: "all" });
  return (
    <Frame active={section} filters={filters}>
      <PageHead title={title} line={line} kicker={words || undefined} />

      <Toolbar lead={<YearKey now={years.now} before={years.before} />}>
        {words && (
          <Link href={sectionHref(section, DEFAULT_FILTERS)} scroll={false} className="press rounded-full px-3 py-1.5 text-[13px] text-ink-2 transition-colors duration-150 hover:text-ink">
            Clear filters
          </Link>
        )}
        <FilterMenu name="Role" value={filters.role_family} options={["all", ...ROLE_FAMILIES].map((value) => ({ value, label: ROLE_FAMILY_LABELS[value], href: to({ role_family: value }) }))} />
        {/* The Remote page is about the work mode itself, so it has no work mode to pick. */}
        {findSection(section)?.usesScope !== false && <FilterMenu name="Work mode" value={filters.scope} options={["all", ...SCOPES].map((value) => ({ value, label: SCOPE_LABELS[value], href: to({ scope: value }) }))} />}
      </Toolbar>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">{children}</div>
    </Frame>
  );
}
