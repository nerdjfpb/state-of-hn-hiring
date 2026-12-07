/**
 * Turns one validated extraction into the rows of the cleaned tables
 * (posts, roles, role_locations). Pure: no database and no network.
 *
 * The two rules that need every post at once (which posts are the same company,
 * which spelling a technology gets) are worked out first by the caller and
 * passed in, so this function stays a plain "one post in, its rows out".
 */
import type { PostExtraction, RoleExtraction } from "../extraction/schema";
import type { CompanyIdentity } from "./company";
import { canonicalCity } from "./location";
import { salaryInUsdAYear, type NoUsdReason, type RateTable } from "./salary";
import { cleanTechnologies } from "./technology";

export interface PostSource {
  id: number;
  /** First day of the thread's month, "2026-03-01". */
  threadMonth: string;
  extraction: PostExtraction;
  model: string;
  effort: string;
  promptVersion: string;
  schemaVersion: string;
  extractedTextHash: string;
}

export interface NormalizeContext {
  company: CompanyIdentity;
  /** Technology names that get another spelling, from pickSpellings. */
  spellings: Map<string, string>;
  /** Left out in production, where the rates on file are used. */
  rates?: RateTable;
}

/** A row of the posts table. The keys are the column names. */
export interface PostRow {
  hn_comment_id: number;
  thread_month: string;
  is_job_post: boolean;
  company_name_raw: string | null;
  company_name: string | null;
  company_key: string | null;
  company_url: string | null;
  company_domain: string | null;
  company_description: string | null;
  industry: string;
  funding_stage: string;
  yc_batch: string | null;
  profitable_stated: boolean;
  contact_type: string;
  ai_tool_use: string;
  company_stack: string[];
  technologies: string[];
  role_count: number;
  extraction_model: string;
  extraction_effort: string;
  prompt_version: string;
  schema_version: string;
  extracted_text_hash: string;
}

/** A row of the roles table. */
export interface RoleRow {
  hn_comment_id: number;
  position: number;
  title: string;
  role_family: string;
  seniority: string[];
  employment_types: string[];
  years_experience_min: number | null;
  work_modes: string[];
  remote_scope: string | null;
  remote_regions: string[];
  timezone_requirement: string | null;
  visa_sponsorship: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: string | null;
  salary_min_usd: number | null;
  salary_max_usd: number | null;
  equity_mentioned: boolean;
  bonus_mentioned: boolean;
  stack_required: string[];
  stack_nice_to_have: string[];
  nice_to_have_skills: string[];
  ai_signal: string;
}

/** A row of the role_locations table. */
export interface RoleLocationRow {
  hn_comment_id: number;
  role_position: number;
  position: number;
  city: string | null;
  country: string | null;
}

export interface NormalizedPost {
  post: PostRow;
  roles: RoleRow[];
  locations: RoleLocationRow[];
  /** Roles left out because an earlier role of the post is the same in every field. */
  duplicateRoles: number;
  /** One entry per role with a salary and no US-dollar figure. */
  salariesWithoutUsd: NoUsdReason[];
}

/** The same value with the keys of every object in order, so two equal roles give the same text whatever order their keys came in. */
function withSortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withSortedKeys);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
    return Object.fromEntries(entries.map(([key, inner]) => [key, withSortedKeys(inner)]));
  }
  return value;
}

/** Drops a role that is the same as an earlier role of the post in every field. */
export function dedupeRoles(roles: RoleExtraction[]): RoleExtraction[] {
  const seen = new Set<string>();
  return roles.filter((role) => {
    const key = JSON.stringify(withSortedKeys(role));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

export function normalizePost(source: PostSource, context: NormalizeContext): NormalizedPost {
  const { extraction, id } = source;
  const month = source.threadMonth.slice(0, 7);
  const kept = dedupeRoles(extraction.roles);
  const companyStack = cleanTechnologies(extraction.company_stack, context.spellings);

  const roles: RoleRow[] = [];
  const locations: RoleLocationRow[] = [];
  const salariesWithoutUsd: NoUsdReason[] = [];
  kept.forEach((role, position) => {
    const required = cleanTechnologies(role.stack_required, context.spellings);
    // A technology listed as both required and nice to have counts as required.
    const niceToHave = cleanTechnologies(role.stack_nice_to_have, context.spellings).filter((name) => !required.includes(name));
    const usd = salaryInUsdAYear(role.salary, month, context.rates);
    if (role.salary !== null && usd.reason !== null) salariesWithoutUsd.push(usd.reason);
    roles.push({
      hn_comment_id: id,
      position,
      title: role.title.trim(),
      role_family: role.role_family,
      seniority: unique(role.seniority),
      employment_types: unique(role.employment_types),
      years_experience_min: role.years_experience_min,
      work_modes: unique(role.work_modes),
      remote_scope: role.remote_scope,
      remote_regions: unique(role.remote_regions),
      timezone_requirement: role.timezone_requirement,
      visa_sponsorship: role.visa_sponsorship,
      salary_min: role.salary?.min ?? null,
      salary_max: role.salary?.max ?? null,
      salary_currency: role.salary?.currency ?? null,
      salary_period: role.salary?.period ?? null,
      salary_min_usd: usd.min,
      salary_max_usd: usd.max,
      equity_mentioned: role.equity_mentioned,
      bonus_mentioned: role.bonus_mentioned,
      stack_required: required,
      stack_nice_to_have: niceToHave,
      nice_to_have_skills: unique(role.nice_to_have_skills.map((skill) => skill.trim()).filter((skill) => skill !== "")),
      ai_signal: role.ai_signal,
    });
    // The same city twice in one role is one location.
    const places = new Map<string, { city: string | null; country: string | null }>();
    for (const location of role.locations) {
      const place = { city: canonicalCity(location.city), country: location.country };
      if (place.city === null && place.country === null) continue;
      places.set(`${place.city ?? ""}|${place.country ?? ""}`, place);
    }
    [...places.values()].forEach((place, index) => {
      locations.push({ hn_comment_id: id, role_position: position, position: index, ...place });
    });
  });

  const post: PostRow = {
    hn_comment_id: id,
    thread_month: source.threadMonth,
    is_job_post: extraction.is_job_post,
    company_name_raw: extraction.company.name,
    company_name: context.company.name,
    company_key: context.company.key,
    company_url: extraction.company.url,
    company_domain: context.company.domain,
    company_description: extraction.company.description,
    industry: extraction.company.industry,
    funding_stage: extraction.funding_stage,
    yc_batch: extraction.yc_batch,
    profitable_stated: extraction.profitable_stated,
    contact_type: extraction.contact_type,
    ai_tool_use: extraction.ai_tool_use,
    company_stack: companyStack,
    // Every technology the post names, wherever it stands: a chart of "posts that mention X" reads this one column.
    technologies: unique([...companyStack, ...roles.flatMap((role) => [...role.stack_required, ...role.stack_nice_to_have])]),
    role_count: roles.length,
    extraction_model: source.model,
    extraction_effort: source.effort,
    prompt_version: source.promptVersion,
    schema_version: source.schemaVersion,
    extracted_text_hash: source.extractedTextHash,
  };

  return { post, roles, locations, duplicateRoles: extraction.roles.length - kept.length, salariesWithoutUsd };
}
