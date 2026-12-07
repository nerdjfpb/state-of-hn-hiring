/**
 * The link preview of each page: the card a chat app or a social site shows
 * when a link to the page is pasted (Slack, LinkedIn, X, a messenger).
 *
 * One card a page, all from one template (preview-card.tsx). A card carries
 * the name of the page and its headline. The headline comes from the same
 * function the page calls, so a card can never say something its page does not.
 *
 * A page with filters on (/tech/backend) and the page of one company show the
 * card of their tab: a picture for every combination would be thousands of
 * files for links that few people share.
 *
 * How a page gets its card:
 *   1. One route draws every card, when the site is built: /card/<page>
 *      (app/card/[page]/route.tsx). No visitor waits for a picture.
 *   2. A page names its card in its metadata: `...previewMeta("pay")`.
 *
 * Next.js has a shorter way, a file called opengraph-image.tsx beside the
 * page. It was tried first (2026-12-07) and does not work here: the chart
 * pages are one route with a catch-all folder ([section]/[[...filters]]),
 * that folder cannot hold the file, and with the file one folder up the
 * catch-all page answers the picture's address itself with "not found". A
 * route of its own outside that folder is what the Next.js docs give for
 * this case.
 *
 * This file draws nothing and loads no font, so a page can import it.
 */
import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { SITE } from "./pages";
import { aiPageHeadline } from "@/components/sections/ai";
import { factsPageHeadline } from "@/components/sections/facts";
import { marketHeadline } from "@/components/sections/market";
import { payPageHeadline } from "@/components/sections/pay";
import { levelsPageHeadline } from "@/components/sections/seniority";
import { techHeadline } from "@/components/sections/tech";
import { workHeadline } from "@/components/sections/work";
import { monthsHeadline } from "@/components/sections/year";
import { builtCounts, builtHeadline, dataYears, whole } from "@/lib/dashboard/built";
import { companiesHeadline } from "@/lib/dashboard/companies";
import { plain } from "@/lib/dashboard/emphasis";
import { DEFAULT_FILTERS, OVERVIEW, SECTIONS, type Filters } from "@/lib/dashboard/filters";
import { SKILL_HEADLINE } from "@/lib/dashboard/skills";
import { hiringHeadline } from "@/lib/dashboard/years";

export interface Preview {
  /** The name of the page, as its tab or its link in the top bar says it. */
  tab: string;
  /** The headline of the page, with its key words in braces (lib/dashboard/emphasis.ts). */
  headline: () => string;
}

/** The headline of each chart page, for a role and a work mode. */
const CHART_HEADLINES: Record<string, (filters: Filters) => string> = {
  [OVERVIEW.id]: hiringHeadline,
  market: marketHeadline,
  ai: aiPageHeadline,
  tech: techHeadline,
  pay: payPageHeadline,
  work: workHeadline,
  seniority: levelsPageHeadline,
  year: monthsHeadline,
};

/** The pages that are not chart pages. The key is the first part of the address. */
const OTHER_PAGES: Record<string, Preview> = {
  companies: { tab: "Companies", headline: companiesHeadline },
  "fun-facts": { tab: "Fun facts", headline: factsPageHeadline },
  "skill-gap": { tab: "Skill gap", headline: () => SKILL_HEADLINE },
  "how-it-was-built": { tab: "How it was built", headline: () => builtHeadline(builtCounts()) },
};

/** Every card of the site, by the first part of the page's address. The first page of the site is "overview". */
export const PREVIEWS: Record<string, Preview> = {
  ...Object.fromEntries([OVERVIEW, ...SECTIONS].map((section) => [section.id, { tab: section.label, headline: () => CHART_HEADLINES[section.id](DEFAULT_FILTERS) }])),
  ...OTHER_PAGES,
};

/** The size the social sites ask for. */
export const CARD_SIZE = { width: 1200, height: 630 };

/**
 * The small print at the foot of every card: "7,147 job posts · 15,572 roles · 2025–2026"
 * on the left, counted from the saved files, and the address of the site on the right.
 * The years stay on the card: most headlines name no year, and a number with
 * no date is read as today's long after it is old.
 */
export function dataLine(): { counts: string; site: string } {
  const counts = builtCounts();
  return { counts: `${whole(counts.jobPosts)} job posts · ${whole(counts.roles)} roles · ${dataYears()}`, site: SITE.host };
}

/** What a screen reader says for the picture: the name of the page and its headline. */
export const previewAlt = (id: string): string => `${PREVIEWS[id].tab}: ${plain(PREVIEWS[id].headline())}`;

/**
 * The address of a card. It ends in a short tag made from the words on the
 * card. An app that showed a link once keeps the picture under its address, so
 * a picture whose words changed needs a new address: after a new month of
 * posts the tag changes by itself.
 */
export function previewPath(id: string): string {
  const data = dataLine();
  const tag = createHash("sha256").update([PREVIEWS[id].tab, PREVIEWS[id].headline(), data.counts, data.site].join("\n")).digest("hex").slice(0, 8);
  return `/card/${id}?v=${tag}`;
}

/**
 * What a page adds to its metadata to name its card:
 *
 *   export const metadata: Metadata = { title: "Pay", description: "…", ...previewMeta("pay") };
 *
 * `id` is a key of PREVIEWS. Next.js adds the title and the description of
 * the page to the card by itself, and the same picture for X.
 *
 * `url` is the address the card stands for: the path of the page itself
 * ("./"), on the live site. An app that counts shares then counts a link with
 * extra words after a "?" for the same page. The chart pages pass their own
 * `path`: see app/[section]/[[...filters]]/page.tsx for why.
 */
export function previewMeta(id: string, path = "./"): Pick<Metadata, "openGraph"> {
  return { openGraph: { type: "website", url: path, siteName: SITE.name, images: [{ url: previewPath(id), ...CARD_SIZE, alt: previewAlt(id), type: "image/png" }] } };
}
