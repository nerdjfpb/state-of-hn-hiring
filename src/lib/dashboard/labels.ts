/**
 * The words shown for the values stored in the data: "staff_plus" is shown as
 * "Staff and above". One place, so a value has the same name on every page.
 */

export const SENIORITY_ORDER = ["intern", "junior", "mid", "senior", "staff_plus", "lead_manager", "not_stated"] as const;
export const SENIORITY_LABELS: Record<string, string> = {
  intern: "Intern",
  junior: "Junior",
  mid: "Mid-level",
  senior: "Senior",
  staff_plus: "Staff and above",
  lead_manager: "Lead or manager",
  not_stated: "No level stated",
};

/** A level as it reads in a sentence: "staff roles", "mid-level pay". */
export const SENIORITY_IN_SENTENCE: Record<string, string> = { intern: "intern", junior: "junior", mid: "mid-level", senior: "senior", staff_plus: "staff", lead_manager: "lead and manager" };

export const STAGE_ORDER = ["bootstrapped", "pre_seed", "seed", "series_a", "series_b", "series_c", "series_d_plus", "public", "not_stated"] as const;
export const STAGE_LABELS: Record<string, string> = {
  bootstrapped: "Bootstrapped",
  pre_seed: "Pre-seed",
  seed: "Seed",
  series_a: "Series A",
  series_b: "Series B",
  series_c: "Series C",
  series_d_plus: "Series D and later",
  public: "Public company",
  not_stated: "Stage not stated",
};

export const INDUSTRY_LABELS: Record<string, string> = {
  ai_ml: "AI and ML",
  developer_tools: "Developer tools",
  fintech: "Fintech",
  healthcare_bio: "Healthcare and biotech",
  security: "Security",
  ecommerce_retail: "E-commerce and retail",
  education: "Education",
  climate_energy: "Climate and energy",
  // The three long ones are kept short: a row of a chart has room for about 26 letters, and a name cut off with "…" says less than a shorter name.
  industrial_robotics_hardware: "Robotics and hardware",
  real_estate_construction: "Real estate and construction",
  media_gaming_entertainment: "Media and games",
  consumer: "Consumer products",
  enterprise_saas: "Enterprise software",
  logistics_transportation: "Logistics and transport",
  government_defense_legal: "Government, defence, legal",
  agency_consulting: "Agencies and consulting",
  other: "Other",
  not_stated: "Industry not stated",
};

export const AI_SIGNAL_ORDER = ["applied_ai", "core_ml", "ai_product_only", "none"] as const;
export const AI_SIGNAL_LABELS: Record<string, string> = {
  applied_ai: "Applied AI roles",
  core_ml: "Core ML roles",
  ai_product_only: "AI company, role is not AI work",
  none: "No AI in the role",
};

/** Short names, for a button or a narrow column. */
export const AI_SIGNAL_SHORT: Record<string, string> = { applied_ai: "Applied AI", core_ml: "Core ML", ai_product_only: "AI company, other work", none: "No AI" };

/** A kind of role as the subject of a sentence: "Core ML roles pay the most". */
export const AI_SIGNAL_IN_SENTENCE: Record<string, string> = { applied_ai: "Applied AI roles", core_ml: "Core ML roles", ai_product_only: "Non-AI roles at AI companies", none: "Roles with no AI" };

const REGION_LABELS: Record<string, string> = {
  EUROPE: "Europe",
  EU: "European Union",
  LATAM: "Latin America",
  NORTH_AMERICA: "North America",
  AMERICAS: "The Americas",
  AFRICA: "Africa",
  EMEA: "Europe, Middle East and Africa",
  APAC: "Asia-Pacific",
  MIDDLE_EAST: "Middle East",
  HK: "Hong Kong",
};

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

/** "US" becomes "United States"; a region code such as "EMEA" becomes its name. */
export function placeName(code: string): string {
  if (REGION_LABELS[code]) return REGION_LABELS[code];
  try {
    return countryNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** A country code as people write it after a city: "London, UK", not "London, GB". */
export const countryShort = (code: string): string => (code === "GB" ? "UK" : code);

/** A place name as it reads in a sentence: "the United States", "the Americas", "Canada". */
export function placeInSentence(code: string): string {
  const name = placeName(code);
  if (name.startsWith("The ")) return `the ${name.slice(4)}`;
  return /^(United |European Union|Netherlands|Philippines|Middle East)/.test(name) ? `the ${name}` : name;
}
