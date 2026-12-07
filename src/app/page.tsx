/**
 * The first page: the overview with no filter chosen. With a filter the same
 * page lives at /overview/<filters>, drawn by src/app/[section].
 */
import type { Metadata } from "next";
import { ChartPage } from "@/components/site/chart-page";
import { previewMeta } from "@/components/site/previews";
import { SearchData } from "@/components/site/search-data";
import { DEFAULT_FILTERS, OVERVIEW } from "@/lib/dashboard/filters";

export const ensureStatic = "navigation";

/** The title and the description are the ones of the site (app/layout.tsx). The page adds its link preview picture. */
export const metadata: Metadata = previewMeta(OVERVIEW.id);

export default function HomePage() {
  return (
    <>
      {/* For search engines: what the site is (components/site/search-data.tsx). It draws nothing. */}
      <SearchData />
      <ChartPage section={OVERVIEW} filters={DEFAULT_FILTERS} />
    </>
  );
}
