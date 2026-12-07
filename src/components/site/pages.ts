/**
 * The areas of the site and where its code lives. The dashboard is every chart
 * page: the overview and the pages by topic (see TopicTabs in tally/frame.tsx).
 *
 * There is no job search: other sites already search these threads, and the
 * point of this one is the numbers and how they were made (decided 2026-12-06).
 *
 * "How it was built" took the place of the planned methodology page (decided
 * 2026-12-07): the page shows the build at a glance. The detail of each step
 * is in the README of the repository.
 */

export const REPOSITORY = "https://github.com/nerdjfpb/state-of-hn-hiring";

/**
 * The address of the live site and its two names (the user's call of 2026-12-07).
 *
 *   name      what the site calls itself: the top bar, the footer, the link
 *             preview pictures, and the end of every page's browser title.
 *   subject   what the site is, for someone who meets it outside the site. It
 *             is in the browser title of the first page, with the years of the
 *             data after it: "Who is hiring? — State of HN Hiring (2025–2026)".
 *             The repository, the launch post and a portfolio use it alone.
 *
 * The address is typed here once and used in two places: the metadata of every
 * page (app/layout.tsx), so that a link preview gets the full address of its
 * picture, and the foot of that picture (preview-card.tsx).
 */
export const SITE = { host: "hn.nerdjfpb.com", url: "https://hn.nerdjfpb.com", name: "Who is hiring?", subject: "State of HN Hiring" };

/**
 * Who built the site. The credit is in the footer of every page (the name
 * links to their site) and in the foot of every share picture (the site is
 * written under it, because a picture cannot be pressed).
 */
export const AUTHOR = { lead: "Built by", name: "Muhammad", site: "nerdjfpb.com", href: "https://nerdjfpb.com" };

/**
 * A page with no `href` is planned and not built yet: it is shown as text with
 * "soon", never as a link to nothing. Give it an `href` when its page exists.
 */
export const SITE_PAGES: { id: string; label: string; href?: string }[] = [
  { id: "dashboard", label: "Dashboard", href: "/" },
  { id: "skill-gap", label: "Skill gap", href: "/skill-gap" },
  { id: "how-it-was-built", label: "How it was built", href: "/how-it-was-built" },
];
