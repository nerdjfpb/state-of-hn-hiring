/**
 * The dashboard's filter bar: role family, remote scope and time range.
 *
 * The chosen filters are part of the page's path, not a query string:
 *
 *   /tech                              all roles, any work mode
 *   /tech/backend                      backend roles
 *   /tech/all/remote-worldwide         any role, remote worldwide
 *
 * Every page compares this year with last year, so no page takes a time range
 * (`usesPeriod` is false for all of them) and a path with one is "not found".
 * The third segment is still read here, because the saved rankings are cut by
 * time range and the helpers that pick their rows use the same names.
 *
 * A path can be built ahead of time and kept as a static page; a query string
 * cannot. So every filter combination is a page that is rendered once and then
 * served as a file, with no server work and no database when someone opens it.
 */
import { ROLE_FAMILIES } from "../extraction/schema";
import type { MetricIndex } from "../metrics/metric";

export interface Filters {
  role_family: string;
  scope: string;
  period: string;
}

export const DEFAULT_FILTERS: Filters = { role_family: "all", scope: "all", period: "all" };

export const SCOPES = ["remote_worldwide", "remote_restricted", "remote_region_not_stated", "onsite_or_hybrid", "not_stated"] as const;

export const ROLE_FAMILY_LABELS: Record<string, string> = {
  all: "All roles",
  software_general: "Software engineer",
  backend: "Backend",
  frontend: "Frontend",
  full_stack: "Full stack",
  mobile: "Mobile",
  ai_ml: "AI and ML",
  data: "Data",
  devops_infra: "DevOps and infrastructure",
  security: "Security",
  engineering_management: "Engineering management",
  design: "Design",
  product: "Product",
  sales_marketing: "Sales and marketing",
  other: "Other roles",
};

export const SCOPE_LABELS: Record<string, string> = {
  all: "Any work mode",
  remote_worldwide: "Remote, worldwide",
  remote_restricted: "Remote, limited to a region",
  remote_region_not_stated: "Remote, region not stated",
  onsite_or_hybrid: "Onsite or hybrid",
  not_stated: "Work mode not stated",
};

export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11" becomes "Nov 2026". */
export function monthLabel(month: string): string {
  const [year, number] = month.split("-");
  return `${MONTH_NAMES[Number(number) - 1]} ${year}`;
}

/** The name of a time range: "All months", "2026", "Last 6 months". */
export function periodLabel(period: string): string {
  if (period === "all") return "All months";
  const last = /^last_(\d+)$/.exec(period);
  if (last) return `Last ${last[1]} months`;
  return period;
}

/** The time ranges in the order the filter lists them: all, the newest ranges, then the years. */
export function periodOptions(index: MetricIndex): string[] {
  const periods = index.periods.map((entry) => entry.period);
  const rank = (period: string) => (period === "all" ? 0 : period.startsWith("last_") ? 1 : 2);
  return [...periods].sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? Number(b.slice(5)) - Number(a.slice(5)) : b.localeCompare(a)));
}

/** The months of a time range, oldest first. */
export function monthsIn(period: string, index: MetricIndex): string[] {
  const range = index.periods.find((entry) => entry.period === period);
  if (!range) return [];
  return index.months.map((entry) => entry.month).filter((month) => month >= range.first_month && month <= range.last_month);
}

/** A value as it is written in a path: remote_worldwide becomes remote-worldwide. */
const toSlug = (value: string) => value.replace(/_/g, "-");
const fromSlug = (slug: string) => slug.replace(/-/g, "_");

/**
 * The path segments after the section name, for a set of filters. Segments that
 * are "all" at the end are left out, so each combination has exactly one path.
 */
export function filterSegments(filters: Filters): string[] {
  const segments = [filters.role_family, filters.scope, filters.period].map(toSlug);
  while (segments.length > 0 && segments[segments.length - 1] === "all") segments.pop();
  return segments;
}

/**
 * Reads the filters from the path segments. Returns null for anything that is
 * not the one path of a known combination, so a mistyped address is "not found"
 * and never a page of zeros.
 */
export function parseFilterSegments(segments: string[] | undefined, index: MetricIndex): Filters | null {
  const [family = "all", scope = "all", period = "all", ...rest] = (segments ?? []).map(fromSlug);
  if (rest.length > 0) return null;
  const filters: Filters = { role_family: family, scope, period };
  if (family !== "all" && !(ROLE_FAMILIES as readonly string[]).includes(family)) return null;
  if (scope !== "all" && !(SCOPES as readonly string[]).includes(scope)) return null;
  if (!index.periods.some((entry) => entry.period === period)) return null;
  if (filterSegments(filters).join("/") !== (segments ?? []).join("/")) return null;
  return filters;
}

/**
 * The address of a section with a set of filters. The overview with no filter
 * is the first page of the site, "/", so it has one address like every other page.
 */
export function sectionHref(section: string, filters: Filters = DEFAULT_FILTERS): string {
  // A page that takes no work mode drops it from its address, so a tab never leads to "not found".
  const segments = filterSegments(findSection(section)?.usesScope === false ? { ...filters, scope: "all" } : filters);
  if (section === OVERVIEW.id && segments.length === 0) return "/";
  return ["", section, ...segments].join("/");
}

/** True when nothing is chosen in the filter bar. */
export function isDefault(filters: Filters): boolean {
  return filters.role_family === "all" && filters.scope === "all" && filters.period === "all";
}

export interface Section {
  id: string;
  label: string; // in the navigation
  title: string; // at the top of the page
  blurb: string; // one sentence on what the page answers
  usesPeriod: boolean; // false when the page compares whole years, so a time range means nothing on it. Every page does now.
  /** False when the page is about the work mode itself (Remote), so cutting it by work mode means nothing. Left out, the page takes one. */
  usesScope?: boolean;
}

/**
 * The first page. With a filter chosen it lives at /overview/..., with none at "/".
 * It compares this year with last year, so it takes no time range.
 */
export const OVERVIEW: Section = { id: "overview", label: "Overview", title: "Overview", blurb: "Tech hiring in numbers, from every monthly “Who is hiring?” thread on Hacker News.", usesPeriod: false };

/**
 * The chart pages under the overview, in the order of the row of tabs. The
 * order is a story read from left to right (the user's order, 2026-12-07):
 * how much hiring there is, what is hired for (AI, technology), on what terms
 * (pay, remote), who is hired and by whom, and last the long view by month.
 * The Companies page and the fun facts come after these: tally/frame.tsx adds them.
 */
export const SECTIONS: Section[] = [
  { id: "market", label: "Market", title: "Companies hiring", blurb: "How many companies hire each month, who is new, and which roles stay open.", usesPeriod: false },
  { id: "ai", label: "AI", title: "AI in the job posts", blurb: "How many roles build AI, and how many job posts expect you to work with AI tools.", usesPeriod: false },
  { id: "tech", label: "Technology", title: "Technology", blurb: "The technologies job posts ask for, which gained and lost ground, and what goes together.", usesPeriod: false },
  { id: "pay", label: "Pay", title: "Pay", blurb: "What roles pay by role, level and technology, and how many show the pay at all.", usesPeriod: false },
  { id: "work", label: "Remote", title: "Remote work and places", blurb: "Remote, hybrid or on site, where remote stops at a border, and which cities hire.", usesPeriod: false, usesScope: false },
  { id: "seniority", label: "Levels and industry", title: "Levels, company stage and industry", blurb: "The level each role asks for, and who is hiring: by funding stage and by industry.", usesPeriod: false },
  { id: "year", label: "Year over year", title: "Month by month, and the long view", blurb: "Each month against the same month a year earlier, the slow and busy seasons, and who came back.", usesPeriod: false },
];

export function findSection(id: string): Section | undefined {
  return id === OVERVIEW.id ? OVERVIEW : SECTIONS.find((section) => section.id === id);
}

/** A short sentence naming the active filters, for page titles and notes: "Backend roles, remote, worldwide". A time range is named only when one is set. */
export function describeFilters(filters: Filters): string {
  const parts: string[] = [];
  parts.push(filters.role_family === "all" ? "All roles" : `${ROLE_FAMILY_LABELS[filters.role_family]} roles`);
  if (filters.scope !== "all") parts.push(SCOPE_LABELS[filters.scope].toLowerCase());
  if (filters.period !== "all") parts.push(periodLabel(filters.period).toLowerCase());
  return parts.join(", ");
}
