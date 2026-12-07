/**
 * The extraction schema: what we pull out of one "Who is hiring?" comment.
 *
 * This is the single source of truth for the field list. The same schema
 * validates the model's output, the hand-written eval labels, and (later) the
 * rows written to `posts` and `roles`. The labelling rules for each field live
 * in evals/LABELING.md.
 *
 * Conventions:
 *   - Record what the post says. Nothing comes from outside knowledge about the company.
 *   - A few fields have an agreed default or inference rule (employment type, work mode, remote
 *     region, currency, company name from a URL). Those rules are written down in evals/LABELING.md.
 *   - "Not stated" is an empty array, null, or the `not_stated` value.
 *   - Objects are strict, so a misspelt key fails validation instead of passing silently.
 */
import { z } from "zod";

/** Bump when a field or an allowed value changes. Stored as posts.extraction_version. */
export const EXTRACTION_SCHEMA_VERSION = "0.4.0";

export const ROLE_FAMILIES = [
  "software_general", // "Software Engineer" with no specialisation named
  "backend",
  "frontend",
  "full_stack",
  "mobile",
  "ai_ml",
  "data",
  "devops_infra",
  "security",
  "engineering_management",
  "design",
  "product",
  "sales_marketing",
  "other",
] as const;

export const SENIORITY_LEVELS = ["intern", "junior", "mid", "senior", "staff_plus", "lead_manager"] as const;
export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "internship"] as const;
export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export const REMOTE_SCOPES = [
  "worldwide", // the post says anywhere, worldwide or global
  "restricted", // a country or region is required, or the post names where the company is; listed in remote_regions
  "not_stated", // remote is offered, but the post names no region and no location
] as const;
export const VISA_SPONSORSHIP = ["yes", "no", "not_stated"] as const;
export const SALARY_PERIODS = ["year", "month", "day", "hour"] as const;

export const AI_SIGNALS = [
  "applied_ai", // the role builds with LLMs, agents or AI APIs
  "core_ml", // the role trains models, does ML research or builds ML infrastructure
  "ai_product_only", // the company or product is AI-branded, but this role is not AI work
  "none",
] as const;

export const FUNDING_STAGES = [
  "bootstrapped",
  "pre_seed",
  "seed",
  "series_a",
  "series_b",
  "series_c",
  "series_d_plus",
  "public",
  "not_stated",
] as const;

export const CONTACT_TYPES = [
  "direct_email", // an email address to apply to
  "application_link", // an ATS, form or careers-page link
  "both",
  "not_stated",
] as const;

/** Does the post talk about using AI tools (coding assistants, coding agents, chat assistants) to do the job? */
export const AI_TOOL_USE = [
  "required", // asked of the candidate: in the requirements, or "you" will work with such tools
  "mentioned", // the team uses them, or they are welcome, optional or a plus
  "not_stated", // nothing about using AI tools to do the job; an AI product alone does not count
] as const;

export const INDUSTRIES = [
  "ai_ml", // AI itself is the product: model labs, AI platforms
  "developer_tools",
  "fintech",
  "healthcare_bio",
  "security",
  "ecommerce_retail",
  "education",
  "climate_energy",
  "industrial_robotics_hardware",
  "real_estate_construction",
  "media_gaming_entertainment",
  "consumer", // travel, social, marketplaces and other consumer products
  "enterprise_saas",
  "logistics_transportation",
  "government_defense_legal",
  "agency_consulting",
  "other",
  "not_stated", // the post does not say what the company does
] as const;

/** Region names accepted in `remote_regions` alongside two-letter country codes. */
export const REMOTE_REGION_NAMES = [
  "EUROPE",
  "EMEA",
  "NORTH_AMERICA",
  "LATAM",
  "AMERICAS",
  "APAC",
  "AFRICA",
  "MIDDLE_EAST",
] as const;

/** ISO 3166-1 alpha-2, upper case: US, GB, DE. "EU" is also accepted. */
const countryCode = z.string().regex(/^[A-Z]{2}$/, "must be a two-letter upper-case country code");
/** ISO 4217, upper case: USD, EUR, GBP. */
const currencyCode = z.string().regex(/^[A-Z]{3}$/, "must be a three-letter upper-case currency code");
const technology = z.string().min(1);

export const locationSchema = z.strictObject({
  city: z.string().min(1).nullable(),
  country: countryCode.nullable(),
});

export const salarySchema = z
  .strictObject({
    min: z.number().positive().nullable(),
    max: z.number().positive().nullable(),
    currency: currencyCode.nullable(), // null when no symbol or code is given and the role is not tied to one country
    period: z.enum(SALARY_PERIODS).nullable(),
  })
  .refine((salary) => salary.min !== null || salary.max !== null, {
    message: "a disclosed salary needs a min or a max; use null for the whole salary if none is given",
  })
  .refine((salary) => salary.min === null || salary.max === null || salary.min <= salary.max, {
    message: "salary min is greater than max",
  });

export const roleSchema = z
  .strictObject({
    title: z.string().min(1),
    role_family: z.enum(ROLE_FAMILIES),
    seniority: z.array(z.enum(SENIORITY_LEVELS)), // every level written in the title or text; empty = none written
    employment_types: z.array(z.enum(EMPLOYMENT_TYPES)).min(1), // full_time when the post names none
    years_experience_min: z.number().int().nonnegative().nullable(),
    work_modes: z.array(z.enum(WORK_MODES)), // onsite when only a city is given; empty = no city and no mode
    locations: z.array(locationSchema), // offices or cities the role is tied to
    remote_scope: z.enum(REMOTE_SCOPES).nullable(), // null unless remote is offered; then never null
    remote_regions: z.array(z.union([countryCode, z.enum(REMOTE_REGION_NAMES)])),
    timezone_requirement: z.string().min(1).nullable(), // free text, as the post puts it
    visa_sponsorship: z.enum(VISA_SPONSORSHIP),
    salary: salarySchema.nullable(), // null = not disclosed
    equity_mentioned: z.boolean(),
    bonus_mentioned: z.boolean(), // bonus, commission, performance pay or profit share on top of base
    stack_required: z.array(technology), // technologies named for this role
    stack_nice_to_have: z.array(technology),
    nice_to_have_skills: z.array(z.string().min(1)), // non-technology extras the post lists as a bonus; not scored
    ai_signal: z.enum(AI_SIGNALS),
  })
  .refine((role) => (role.remote_scope !== null) === role.work_modes.includes("remote"), {
    message: "remote_scope must be set when work_modes includes remote, and null otherwise",
    path: ["remote_scope"],
  })
  .refine((role) => (role.remote_regions.length > 0) === (role.remote_scope === "restricted"), {
    message: "remote_regions must be filled when remote_scope is restricted, and empty otherwise",
    path: ["remote_regions"],
  });

export const companySchema = z.strictObject({
  name: z.string().min(1).nullable(),
  url: z.string().min(1).nullable(),
  description: z.string().min(1).nullable(), // one line; not scored in the eval
  industry: z.enum(INDUSTRIES),
});

export const postExtractionSchema = z
  .strictObject({
    is_job_post: z.boolean(), // false for questions, meta comments and job seekers
    company: companySchema,
    funding_stage: z.enum(FUNDING_STAGES),
    yc_batch: z.string().regex(/^[WSFX]\d{2}$/, 'must look like "W22" or "S19"').nullable(),
    profitable_stated: z.boolean(),
    contact_type: z.enum(CONTACT_TYPES),
    ai_tool_use: z.enum(AI_TOOL_USE), // how the work is done; what the role builds is roles.ai_signal
    company_stack: z.array(technology), // "our stack is ..." in a post with several roles; one role = that role's stack
    roles: z.array(roleSchema),
  })
  .refine((post) => post.is_job_post || post.roles.length === 0, {
    message: "a post that is not a job post must have no roles",
    path: ["roles"],
  })
  .refine((post) => !post.is_job_post || post.roles.length > 0, {
    message: "a job post must have at least one role",
    path: ["roles"],
  });

export type PostExtraction = z.infer<typeof postExtractionSchema>;
export type RoleExtraction = z.infer<typeof roleSchema>;
