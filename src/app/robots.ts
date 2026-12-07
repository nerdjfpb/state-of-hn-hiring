/**
 * /robots.txt: what a search engine may read. All of it, because every page is
 * public. The link preview pictures (/card/...) have to stay open too: the
 * apps that draw a link preview obey this file like a search engine does.
 *
 * It also says where the list of the pages is (sitemap.ts).
 */
import type { MetadataRoute } from "next";
import { SITE } from "@/components/site/pages";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE.url}/sitemap.xml` };
}
