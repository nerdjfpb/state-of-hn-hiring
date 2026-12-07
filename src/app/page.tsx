/**
 * The first page: the overview with no filter chosen. With a filter the same
 * page lives at /overview/<filters>, drawn by src/app/[section].
 */
import type { Metadata } from "next";
import { ChartPage } from "@/components/site/chart-page";
import { previewMeta } from "@/components/site/previews";
import { DEFAULT_FILTERS, OVERVIEW } from "@/lib/dashboard/filters";

export const ensureStatic = "navigation";

/** The title and the description are the ones of the site (app/layout.tsx). The page adds its link preview picture. */
export const metadata: Metadata = previewMeta(OVERVIEW.id);

export default function HomePage() {
  return <ChartPage section={OVERVIEW} filters={DEFAULT_FILTERS} />;
}
