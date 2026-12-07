/**
 * What the site is, in the form a search engine reads: schema.org, as JSON in
 * a script tag. It is on the first page only, and it draws nothing.
 *
 *   WebSite   the two names of the site and its address, so a search result
 *             can show the name of the site and not a guess from a title.
 *   Dataset   the numbers as a set of data: what they count, the months they
 *             cover, who made them, when they last changed and where the
 *             files are. A search for data (Google Dataset Search) can then
 *             list the site.
 *
 * Nothing is typed here that the pages do not say: the names and the
 * addresses come from pages.ts, the months and the date from the data.
 */
import { dataYears } from "@/lib/dashboard/built";
import { metricIndex } from "@/lib/metrics/files";
import { AUTHOR, REPOSITORY, SITE } from "./pages";

export function SearchData() {
  const months = metricIndex.months;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: SITE.name, alternateName: SITE.subject, url: SITE.url },
      {
        "@type": "Dataset",
        name: `${SITE.subject} (${dataYears()})`,
        description: "Counts from every monthly “Who is hiring?” thread on Hacker News, month by month: job posts, roles, companies, pay, remote work, technologies and AI. Each number comes from a saved SQL query in the repository.",
        url: SITE.url,
        sameAs: REPOSITORY,
        creator: { "@type": "Person", name: AUTHOR.name, url: AUTHOR.href },
        // The first month to the last, as ISO 8601 writes a span: "2025-01/2026-12".
        temporalCoverage: `${months[0].month}/${months[months.length - 1].month}`,
        dateModified: metricIndex.posts_ingested_at,
        isAccessibleForFree: true,
      },
    ],
  };
  // "<" is written as its code, so no text in the data can end the script tag (the Next.js guide on JSON-LD).
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
