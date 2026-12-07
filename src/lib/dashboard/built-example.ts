/**
 * The one post that the picture on "How it was built" follows, from a comment
 * on Hacker News to a bar in a chart.
 *
 * It is a real post: one of the 50 labelled by hand, so the answer the model
 * gave for it is saved in the repository and can be checked. The user picked
 * it on 2026-12-07 out of three. It is a company's post, with no person's
 * name and no email address in it.
 *
 * Three kinds of facts, as in built.ts:
 *
 *   quoted     a short excerpt of the post, word for word, cut where "…" stands
 *   returned   what the model returned for it (evals/runs/v5/claude-opus-5-5.low.json)
 *   counted    the numbers this post is one part of, from the saved metric
 *              files. They are worked out in built.ts (exampleCounts), not
 *              here: this file is loaded by the browser, and must not pull
 *              the metric files in with it.
 *
 * A test (built-example.test.ts) fails when `returned` is not what the saved
 * run holds, when it differs from the hand label, when a quoted piece is not
 * in the post, or when a counted number does not come out of the files.
 */

/** The steps of the picture, in order. The stack under it lists its tools by the same names. */
export const SCENE_STEPS = ["Collect", "Store", "Read", "Check", "Clean", "Count", "Show"] as const;

/** What the model returned for the post: the fields the picture shows, as they are in the saved run. */
export const RETURNED = {
  company: "Spacelift",
  funding_stage: "series_c",
  title: "Senior Software Engineer",
  role_family: "backend",
  work_modes: ["remote"],
  remote_regions: ["EUROPE"],
  salary: { min: 80000, max: 110000, currency: "USD", period: "year" },
  stack_required: ["Go", "AWS"],
  stack_nice_to_have: ["Terraform", "Pulumi", "Ansible", "CloudFormation", "Kubernetes", "SaltStack"],
} as const;

/** The fields of the picture, in the order the post gives them. `key` is the name of the field in the schema. */
export const FIELDS = [
  { id: "company", key: "company", value: RETURNED.company },
  { id: "work", key: "work_modes", value: "Remote, Europe only" },
  { id: "title", key: "title", value: RETURNED.title },
  { id: "pay", key: "salary", value: "$80,000 to $110,000 a year" },
  { id: "funding", key: "funding_stage", value: "Series C" },
  { id: "must", key: "stack_required", value: RETURNED.stack_required.join(", ") },
  { id: "family", key: "role_family", value: "Backend" },
  { id: "nice", key: "stack_nice_to_have", value: RETURNED.stack_nice_to_have.join(", ") },
] as const;

export type FieldId = (typeof FIELDS)[number]["id"];

/** A piece of the excerpt. With `field`, it is the words the model took that field from. */
export interface Piece {
  text: string;
  field?: FieldId;
}

export const POST = {
  id: 47606145,
  month: "2026-04",
  monthName: "April 2026",
  url: "https://news.ycombinator.com/item?id=47606145",
  /** The excerpt, a paragraph a line. Every piece is in the post word for word; "…" marks a cut. */
  excerpt: [
    [
      { text: "Spacelift", field: "company" },
      { text: " | " },
      { text: "Remote (Europe)", field: "work" },
      { text: " | Full-time | " },
      { text: "Senior Software Engineer", field: "title" },
      { text: " | " },
      { text: "$80k-$110k+", field: "pay" },
      { text: " (can go higher)" },
    ],
    [{ text: "We're a VC-funded startup (recently raised " }, { text: "$51M Series C", field: "funding" }, { text: ") building an infrastructure orchestrator …" }],
    [
      { text: "On the backend we're using 100% " },
      { text: "Go with AWS", field: "must" },
      { text: " primitives. We're looking for " },
      { text: "backend developers", field: "family" },
      { text: " … Ideally you'd have experience working with an IaC tool, i.e. " },
      { text: "Terraform, Pulumi, Ansible, CloudFormation, Kubernetes, or SaltStack", field: "nice" },
      { text: "." },
    ],
  ] satisfies Piece[][],
} as const;

/** The technology the last two steps follow into a chart. It is the first one the post requires. */
export const FOLLOWED = RETURNED.stack_required[0];

/** The numbers the post is one part of. Worked out from the saved files by exampleCounts() in built.ts. */
export interface ExampleCounts {
  /** Top-level comments in the thread the post is in. */
  threadComments: number;
  /** Job posts of each year that name the followed technology, and all job posts of that year. */
  now: { year: string; posts: number; of: number };
  before: { year: string; posts: number; of: number };
  /** The months the company posted in, out of all months in the data. */
  companyMonths: number;
  ofMonths: number;
}
