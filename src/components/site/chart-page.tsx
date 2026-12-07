/**
 * One page of charts. The first page ("/") and every /<section>/<filters>
 * page come through this one component, so they cannot drift apart.
 *
 * Every page is drawn with the Tally design system and compares this year
 * with last year (components/sections/topic-page.tsx is their shared shape).
 */
import type { ReactNode } from "react";
import { AiPage } from "@/components/sections/ai";
import { MarketPage } from "@/components/sections/market";
import { OverviewPage } from "@/components/sections/overview";
import { PayPage } from "@/components/sections/pay";
import { SeniorityPage } from "@/components/sections/seniority";
import { TechPage } from "@/components/sections/tech";
import { WorkPage } from "@/components/sections/work";
import { YearPage } from "@/components/sections/year";
import type { Filters, Section } from "@/lib/dashboard/filters";

const PAGES: Record<string, (props: { filters: Filters }) => ReactNode> = {
  overview: OverviewPage,
  market: MarketPage,
  year: YearPage,
  work: WorkPage,
  pay: PayPage,
  tech: TechPage,
  ai: AiPage,
  seniority: SeniorityPage,
};

export function ChartPage({ section, filters }: { section: Section; filters: Filters }) {
  const Page = PAGES[section.id];
  return <Page filters={filters} />;
}
