/**
 * Types shared by the label review page (browser) and its server code.
 * Nothing here touches files or the database, so it is safe to import anywhere.
 */
import type { PostExtraction, RoleExtraction } from "../extraction/schema";

export interface ReviewCase {
  id: number;
  url: string;
  threadMonth: string;
  tags: string[];
  status: "draft" | "verified";
  split: "tune" | "holdout";
  notes: string[];
  /** null when the saved label does not pass the extraction schema. */
  expected: PostExtraction | null;
  /** Why the saved label is rejected, if it is. */
  problems: string[];
  /** The post as plain text; null if it could not be loaded. */
  text: string | null;
  author: string | null;
  postedAt: string | null;
}

export interface ReviewData {
  schemaVersion: string;
  cases: ReviewCase[];
  /** Set when the posts could not be read from the database. */
  postsError: string | null;
}

export interface SaveCaseInput {
  id: number;
  expected: unknown;
  status: "draft" | "verified";
  notes: string[];
}

export type SaveCaseResult = { ok: true } | { ok: false; errors: string[] };

/** A new role with the agreed defaults. The title is left for the reviewer. */
export function emptyRole(): RoleExtraction {
  return {
    title: "",
    role_family: "software_general",
    seniority: [],
    employment_types: ["full_time"],
    years_experience_min: null,
    work_modes: [],
    locations: [],
    remote_scope: null,
    remote_regions: [],
    timezone_requirement: null,
    visa_sponsorship: "not_stated",
    salary: null,
    equity_mentioned: false,
    bonus_mentioned: false,
    stack_required: [],
    stack_nice_to_have: [],
    nice_to_have_skills: [],
    ai_signal: "none",
  };
}

/** The label for a comment that is not a job post: everything empty. */
export function nonJobPost(): PostExtraction {
  return {
    is_job_post: false,
    company: { name: null, url: null, description: null, industry: "not_stated" },
    funding_stage: "not_stated",
    yc_batch: null,
    profitable_stated: false,
    contact_type: "not_stated",
    ai_tool_use: "not_stated",
    company_stack: [],
    roles: [],
  };
}
