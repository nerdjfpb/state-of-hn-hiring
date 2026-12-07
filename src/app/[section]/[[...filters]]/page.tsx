/**
 * One page of charts with one set of filters, for example /tech/backend/remote-worldwide.
 * The overview with a filter is here too, as /overview/backend. With no filter
 * it is the first page of the site, "/", so /overview alone is "not found".
 *
 * The filters are part of the path, so every combination is its own static
 * page: it is rendered once, kept, and then served as a file. `ensureStatic`
 * makes the build fail if someone later adds code here that would need a
 * server or a database for each visitor.
 *
 * `instant = false`: Next.js likes to show a frame the moment a link is
 * clicked and fill it in after. Here everything on the page (the active tab,
 * the title, the filter bar, every chart) depends on the path, so there is no
 * frame worth showing. The reader keeps the page they are on until the next
 * one, a ready-made file, has arrived. That also keeps the whole page in the
 * HTML, readable without JavaScript.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChartPage } from "@/components/site/chart-page";
import { previewMeta } from "@/components/site/previews";
import { describeFilters, findSection, isDefault, OVERVIEW, parseFilterSegments, sectionHref, SECTIONS } from "@/lib/dashboard/filters";
import { metricIndex } from "@/lib/metrics/files";

export const ensureStatic = "navigation";
export const instant = false;

/** The pages built ahead of time: each section with no filter. Every other combination is built the first time it is opened. */
export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section: section.id, filters: [] as string[] }));
}

/** The section and filters of a path, or null when the path is not one the site has. */
function read(params: { section: string; filters?: string[] }) {
  const section = findSection(params.section);
  if (!section) return null;
  const filters = parseFilterSegments(params.filters, metricIndex);
  if (!filters || (!section.usesPeriod && filters.period !== "all")) return null;
  if (section.usesScope === false && filters.scope !== "all") return null;
  if (section.id === OVERVIEW.id && isDefault(filters)) return null;
  return { section, filters };
}

export async function generateMetadata({ params }: PageProps<"/[section]/[[...filters]]">): Promise<Metadata> {
  const page = read(await params);
  if (!page) return {};
  const { section, filters } = page;
  /*
   * The address of the page, written out from its filters. The layout leaves
   * it to Next.js ("./", the path of the page being drawn), and that is right
   * for every other page. Here it was wrong on Vercel (found on the live site,
   * 2026-12-08): a page with two filters, built on its first visit, got
   * /tech/backend%2Fremote-worldwide, with "%2F" where the "/" is.
   */
  const address = sectionHref(section.id, filters);
  return {
    title: isDefault(filters) ? section.title : `${section.title}: ${describeFilters(filters)}`,
    description: section.blurb,
    alternates: { canonical: address },
    // With filters on, the link preview picture is still the one of the tab.
    ...previewMeta(section.id, address),
  };
}

export default async function SectionPage({ params }: PageProps<"/[section]/[[...filters]]">) {
  const page = read(await params);
  if (!page) notFound();
  return <ChartPage section={page.section} filters={page.filters} />;
}
