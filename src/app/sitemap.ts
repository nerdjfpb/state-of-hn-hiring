/**
 * /sitemap.xml: the list of the pages, for a search engine. It finds a page
 * from this list on the first day, and not only when it has followed a link to it.
 *
 * In the list: the first page, every chart page with no filter, the pages of
 * the top bar, and every company that has a page. Not in it: a chart page with
 * a filter chosen (/tech/backend). Those are the same charts cut smaller, and
 * there are thousands of them. A search engine may still read one it finds.
 *
 * Every page is drawn from the saved numbers, so the day a page last changed
 * is the day the posts were last read. That date is in the data: reading
 * today's date here would make this file new on every request.
 */
import type { MetadataRoute } from "next";
import { SITE, SITE_PAGES } from "@/components/site/pages";
import { timelineKeys } from "@/lib/dashboard/companies";
import { SECTIONS, sectionHref } from "@/lib/dashboard/filters";
import { metricIndex } from "@/lib/metrics/files";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...SITE_PAGES.flatMap((page) => (page.href ? [page.href] : [])),
    ...SECTIONS.map((section) => sectionHref(section.id)),
    "/companies",
    "/fun-facts",
    ...[...timelineKeys()].sort().map((key) => `/companies/${key}`),
  ];
  // The first page is written without the last slash, like its canonical address (app/layout.tsx).
  return paths.map((path) => ({ url: path === "/" ? SITE.url : `${SITE.url}${path}`, lastModified: metricIndex.posts_ingested_at }));
}
