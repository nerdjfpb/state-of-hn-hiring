/**
 * Tests for the normalisation rules: company names, technologies, cities,
 * salaries, and the rows built from one extraction.
 *
 *   pnpm test
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PostExtraction, RoleExtraction } from "../extraction/schema";
import { cleanCompanyName, companyDomain, companyNameKey, companySlug, groupCompanies, isPlaceholderCompany } from "./company";
import { canonicalCity } from "./location";
import { dedupeRoles, normalizePost, type PostSource } from "./post";
import { salaryInUsdAYear, usdPerUnit } from "./salary";
import { canonicalTechnology, cleanTechnologies, looseTechnologyKey, pickSpellings } from "./technology";

const RATES = { "2026-03": { EUR: 1.1, INR: 0.011 } };

function role(overrides: Partial<RoleExtraction> = {}): RoleExtraction {
  return {
    title: "Backend Engineer",
    role_family: "backend",
    seniority: ["senior"],
    employment_types: ["full_time"],
    years_experience_min: null,
    work_modes: ["onsite"],
    locations: [{ city: "Berlin", country: "DE" }],
    remote_scope: null,
    remote_regions: [],
    timezone_requirement: null,
    visa_sponsorship: "not_stated",
    salary: null,
    equity_mentioned: false,
    bonus_mentioned: false,
    stack_required: ["Go"],
    stack_nice_to_have: [],
    nice_to_have_skills: [],
    ai_signal: "none",
    ...overrides,
  };
}

function source(roles: RoleExtraction[], overrides: Partial<PostExtraction> = {}): PostSource {
  return {
    id: 1,
    threadMonth: "2026-03-01",
    model: "claude-opus-5-5",
    effort: "low",
    promptVersion: "v5",
    schemaVersion: "0.4.0",
    extractedTextHash: "abc",
    extraction: {
      is_job_post: true,
      company: { name: "Acme Inc.", url: "https://acme.dev/jobs", description: null, industry: "developer_tools" },
      funding_stage: "not_stated",
      yc_batch: null,
      profitable_stated: false,
      contact_type: "application_link",
      ai_tool_use: "not_stated",
      company_stack: [],
      roles,
      ...overrides,
    },
  };
}

const ACME = { key: "acme", name: "Acme", domain: "acme.dev" };

test("a company name loses its legal form and trailing bracket, and nothing else", () => {
  assert.equal(cleanCompanyName("Mechanize Inc."), "Mechanize");
  assert.equal(cleanCompanyName("Fluency, Inc."), "Fluency");
  assert.equal(cleanCompanyName("Hudson River Trading (HRT)"), "Hudson River Trading");
  assert.equal(cleanCompanyName("Acme GmbH (YC S24)"), "Acme");
  assert.equal(cleanCompanyName("Factory AI"), "Factory AI");
  assert.equal(cleanCompanyName("Parabola Labs"), "Parabola Labs");
  assert.equal(cleanCompanyName("(stealth)"), "(stealth)");
});

test("spellings of one company share a name key; the stored key is readable", () => {
  assert.equal(companyNameKey("RINSE"), companyNameKey("Rinse"));
  assert.equal(companyNameKey("Spruce ID"), companyNameKey("SpruceID"));
  assert.equal(companyNameKey("Weave Bio"), companyNameKey("Weave.bio"));
  assert.equal(companyNameKey("Klara Inc"), companyNameKey("Klara Inc."));
  assert.notEqual(companyNameKey("Lightning AI"), companyNameKey("Lightning Labs"));
  assert.equal(companySlug("Hudson River Trading"), "hudson-river-trading");
  assert.equal(companySlug("Zürich Café"), "zurich-cafe");
});

test("a link gives the company's own site, and a shared host gives none", () => {
  assert.equal(companyDomain("https://www.rinse.com"), "rinse.com");
  assert.equal(companyDomain("sumble.com"), "sumble.com");
  assert.equal(companyDomain("https://careers.ecosmic.space/jobs/7609407"), "ecosmic.space");
  assert.equal(companyDomain("https://jobs.example.co.uk/apply"), "example.co.uk");
  assert.equal(companyDomain("https://jobs.lever.co/acme"), null);
  assert.equal(companyDomain("https://www.ycombinator.com/companies/thunder-compute/jobs"), null);
  assert.equal(companyDomain("https://acme.notion.site/Jobs"), null);
  assert.equal(companyDomain("mailto:jobs@acme.dev"), null);
  assert.equal(companyDomain("not a link"), null);
  assert.equal(companyDomain(null), null);
});

test("posts of one company are put together by name, and by site when one name starts with the other", () => {
  const post = (id: number, name: string | null, url: string | null, author: string, month = "2025-01") => ({ id, name, url, author, month });
  const { byPost, merged, sameSiteKeptApart, sameNameSplit } = groupCompanies([
    post(1, "RINSE", "https://www.rinse.com", "ann"),
    post(2, "RINSE", null, "ann", "2025-02"),
    post(3, "Rinse", "https://jobs.lever.co/rinse", "bob", "2025-03"),
    post(4, "Microsoft Research", "https://www.microsoft.com/research", "cy"),
    post(5, "Microsoft Research", "https://www.microsoft.com/research", "cy", "2025-02"),
    post(6, "Microsoft", "https://careers.microsoft.com", "dee"),
    post(7, "Cash App", "https://block.xyz/careers", "eve"),
    post(8, "Afterpay", "https://block.xyz/careers", "fay"),
    post(9, "Lightning AI", "https://lightning.ai", "gus"),
    post(10, "Lightning Labs", "https://lightning.engineering", "hal"),
    post(20, null, null, "ivy"),
    post(21, "Stealth AI Startup", null, "jo"),
    post(22, "Stealth AI Startup", null, "jo", "2025-02"),
  ]);
  // Not all capitals wins over the more common "RINSE".
  assert.deepEqual(byPost.get(1), { key: "rinse", name: "Rinse", domain: "rinse.com" });
  assert.equal(byPost.get(2), byPost.get(1));
  assert.equal(byPost.get(3), byPost.get(1));
  // The shortest name is the company, although the longer one is more common.
  assert.deepEqual(byPost.get(4), { key: "microsoft", name: "Microsoft", domain: "microsoft.com" });
  assert.equal(byPost.get(6), byPost.get(4));
  assert.notEqual(byPost.get(7)!.key, byPost.get(8)!.key);
  assert.notEqual(byPost.get(9)!.key, byPost.get(10)!.key);
  assert.deepEqual(byPost.get(20), { key: null, name: null, domain: null });
  // Two stealth posts are never put together: nobody knows whether they are the same company.
  assert.deepEqual(byPost.get(21), { key: null, name: "Stealth AI Startup", domain: null });
  assert.deepEqual(merged.map((group) => group.name), ["Microsoft", "Rinse"]);
  assert.deepEqual(sameSiteKeptApart, [{ domain: "block.xyz", names: ["Afterpay", "Cash App"] }]);
  assert.deepEqual(sameNameSplit, []);
});

test("one name with several sites is one company only when the sites or the accounts say so", () => {
  const post = (id: number, name: string, url: string | null, author: string) => ({ id, name, url, author, month: "2025-01" });
  const { byPost, sameNameSplit } = groupCompanies([
    // The sites differ in the ending alone.
    post(1, "Anterior", "https://anterior.com", "saul"),
    post(2, "Anterior", "https://anterior.app", "ansgar"),
    // One account posted under both sites.
    post(3, "Alembic", "https://alembic.com", "lap"),
    post(4, "Alembic", "https://getalembic.com/careers", "lap"),
    // Different sites and different accounts: two companies with one name.
    post(5, "Runway", "https://runwayml.com", "wise"),
    post(6, "Runway", "https://runwayml.com/careers", "viking"),
    post(7, "Runway", "https://runway.com", "cat"),
    post(8, "Runway", null, "cat"),
    post(9, "Runway", null, "stranger"),
  ]);
  assert.equal(byPost.get(1)!.key, "anterior");
  assert.equal(byPost.get(2), byPost.get(1));
  assert.equal(byPost.get(3)!.key, "alembic");
  assert.equal(byPost.get(4), byPost.get(3));
  assert.deepEqual(byPost.get(5), { key: "runway-runwayml-com", name: "Runway", domain: "runwayml.com" });
  assert.equal(byPost.get(6), byPost.get(5));
  assert.deepEqual(byPost.get(7), { key: "runway-runway-com", name: "Runway", domain: "runway.com" });
  // No link: the post goes with the company its account posted for; an unknown account, with the company that has more posts.
  assert.equal(byPost.get(8), byPost.get(7));
  assert.equal(byPost.get(9), byPost.get(5));
  assert.deepEqual(sameNameSplit, [{ name: "Runway", companies: [["runway.com"], ["runwayml.com"]] }]);
});

test("placeholder names are recognised, and a real name with a similar word is not", () => {
  for (const name of ["Stealth", "STEALTH", "Stealth Startup", "Small & Stealthy", "Confidential", "Unlaunched Healthcare Startup"]) {
    assert.equal(isPlaceholderCompany(name), true, name);
  }
  for (const name of ["StartupHakk", "The Boeing Company", "Equity Trust Company"]) assert.equal(isPlaceholderCompany(name), false, name);
});

test("technology aliases cover the spellings found in the data", () => {
  assert.equal(canonicalTechnology("Apache Iceberg"), "Iceberg");
  assert.equal(canonicalTechnology("Apache Kafka"), "Kafka");
  assert.equal(canonicalTechnology("Apache HTTP Server"), "Apache HTTP Server");
  assert.equal(canonicalTechnology("Apache"), "Apache");
  assert.equal(canonicalTechnology("ArgoCD"), "Argo CD");
  assert.equal(canonicalTechnology("REST APIs"), "REST");
  assert.equal(canonicalTechnology("HuggingFace Transformers"), "Hugging Face Transformers");
  assert.equal(canonicalTechnology("Ruby on Rails"), "Rails");
});

test("one spelling is picked for names that differ only by case, spaces or punctuation", () => {
  assert.equal(looseTechnologyKey("Argo CD"), looseTechnologyKey("argo-cd"));
  assert.notEqual(looseTechnologyKey("C"), looseTechnologyKey("C++"));
  assert.notEqual(looseTechnologyKey("C"), looseTechnologyKey("C#"));
  const changes = pickSpellings(new Map([["pandas", 19], ["Pandas", 10], ["Unix", 44], ["UNIX", 7], ["RasterIO", 3], ["Rasterio", 3], ["Go", 500], ["C", 5], ["C++", 9]]));
  assert.deepEqual([...changes.entries()].sort(), [["Pandas", "pandas"], ["Rasterio", "RasterIO"], ["UNIX", "Unix"]]);
});

test("a technology list is cleaned: aliases, vague words out, repeats out, order kept", () => {
  const spellings = new Map([["Pandas", "pandas"]]);
  assert.deepEqual(cleanTechnologies(["Postgres", "Cloud", "postgresql", "Pandas", "AWS Lambda", "Containers", " Go "], spellings), [
    "PostgreSQL",
    "pandas",
    "Lambda",
    "Go",
  ]);
});

test("city spellings", () => {
  assert.equal(canonicalCity("Bengaluru"), "Bangalore");
  assert.equal(canonicalCity("Zürich"), "Zurich");
  assert.equal(canonicalCity("Washington DC"), "Washington");
  assert.equal(canonicalCity("San Francisco Bay Area"), "Bay Area");
  assert.equal(canonicalCity(" Berlin "), "Berlin");
  assert.equal(canonicalCity(null), null);
});

test("a salary becomes US dollars a year at the rate of the post's month", () => {
  assert.equal(usdPerUnit("USD", "1999-01", RATES), 1);
  assert.deepEqual(salaryInUsdAYear({ min: 150000, max: 200000, currency: "USD", period: "year" }, "2026-03", RATES), { min: 150000, max: 200000, reason: null });
  assert.deepEqual(salaryInUsdAYear({ min: 80000, max: null, currency: "EUR", period: "year" }, "2026-03", RATES), { min: 88000, max: null, reason: null });
  assert.deepEqual(salaryInUsdAYear({ min: 3000, max: 3525, currency: "EUR", period: "month" }, "2026-03", RATES), { min: 39600, max: 46530, reason: null });
});

test("a salary with no comparable yearly figure says why", () => {
  assert.equal(salaryInUsdAYear(null, "2026-03", RATES).reason, "no_salary");
  assert.equal(salaryInUsdAYear({ min: 75, max: 150, currency: "USD", period: "hour" }, "2026-03", RATES).reason, "hourly_or_daily");
  assert.equal(salaryInUsdAYear({ min: 100000, max: null, currency: null, period: "year" }, "2026-03", RATES).reason, "no_currency");
  assert.equal(salaryInUsdAYear({ min: 35000, max: 50000, currency: "USD", period: null }, "2026-03", RATES).reason, "no_period");
  assert.equal(salaryInUsdAYear({ min: 100000, max: null, currency: "EUR", period: "year" }, "2027-01", RATES).reason, "no_rate");
  assert.equal(salaryInUsdAYear({ min: 100000, max: null, currency: "XYZ", period: "year" }, "2026-03", RATES).reason, "no_rate");
});

test("the rates on file cover the currencies and months of the posts", () => {
  for (const currency of ["EUR", "GBP", "CAD", "INR", "PLN", "CHF", "AUD", "JPY", "MYR", "SGD", "NPR"]) {
    for (const month of ["2025-01", "2026-12"]) assert.ok((usdPerUnit(currency, month) ?? 0) > 0, `${currency} ${month}`);
  }
});

test("a role that repeats an earlier role in every field is dropped; a role that differs anywhere is kept", () => {
  const salary = { min: 100000, max: 120000, currency: "EUR", period: "year" as const };
  assert.equal(dedupeRoles([role(), role()]).length, 1);
  assert.equal(dedupeRoles([role({ salary }), role({ salary: { ...salary, max: 130000 } })]).length, 2);
  assert.equal(dedupeRoles([role(), role({ locations: [{ city: "Munich", country: "DE" }] })]).length, 2);
  assert.equal(dedupeRoles([role(), role({ title: "Backend Engineer II" })]).length, 2);
});

test("one extraction becomes a post row, role rows and location rows", () => {
  const result = normalizePost(
    source(
      [
        role({
          salary: { min: 80000, max: 100000, currency: "EUR", period: "year" },
          stack_required: ["Golang", "Postgres", "Cloud"],
          stack_nice_to_have: ["postgresql", "k8s"],
          locations: [
            { city: "Zürich", country: "CH" },
            { city: "Zurich", country: "CH" },
            { city: null, country: "DE" },
          ],
        }),
        role({ salary: { min: 80000, max: 100000, currency: "EUR", period: "year" }, stack_required: ["Golang", "Postgres", "Cloud"], stack_nice_to_have: ["postgresql", "k8s"], locations: [{ city: "Zürich", country: "CH" }, { city: "Zurich", country: "CH" }, { city: null, country: "DE" }] }),
        role({ title: "Contractor", salary: { min: 60, max: 90, currency: "USD", period: "hour" }, stack_required: [], locations: [] }),
      ],
      { company_stack: ["TypeScript", "React.js"] },
    ),
    { company: ACME, spellings: new Map(), rates: RATES },
  );
  assert.equal(result.duplicateRoles, 1);
  assert.equal(result.post.role_count, 2);
  assert.equal(result.post.company_name_raw, "Acme Inc.");
  assert.equal(result.post.company_name, "Acme");
  assert.equal(result.post.company_key, "acme");
  assert.equal(result.post.company_domain, "acme.dev");
  assert.deepEqual(result.post.company_stack, ["TypeScript", "React"]);
  assert.deepEqual(result.post.technologies, ["TypeScript", "React", "Go", "PostgreSQL", "Kubernetes"]);
  assert.deepEqual(result.roles.map((row) => row.position), [0, 1]);
  assert.deepEqual(result.roles[0].stack_required, ["Go", "PostgreSQL"]);
  assert.deepEqual(result.roles[0].stack_nice_to_have, ["Kubernetes"]);
  assert.deepEqual([result.roles[0].salary_min_usd, result.roles[0].salary_max_usd], [88000, 110000]);
  assert.deepEqual([result.roles[1].salary_min, result.roles[1].salary_min_usd], [60, null]);
  assert.deepEqual(result.salariesWithoutUsd, ["hourly_or_daily"]);
  assert.deepEqual(result.locations, [
    { hn_comment_id: 1, role_position: 0, position: 0, city: "Zurich", country: "CH" },
    { hn_comment_id: 1, role_position: 0, position: 1, city: null, country: "DE" },
  ]);
});

test("a comment that is not a job post gives a post row and no roles", () => {
  const result = normalizePost(
    source([], { is_job_post: false, company: { name: null, url: null, description: null, industry: "not_stated" }, contact_type: "not_stated" }),
    { company: { key: null, name: null, domain: null }, spellings: new Map(), rates: RATES },
  );
  assert.equal(result.post.is_job_post, false);
  assert.equal(result.post.role_count, 0);
  assert.deepEqual([result.roles, result.locations, result.post.technologies], [[], [], []]);
});
