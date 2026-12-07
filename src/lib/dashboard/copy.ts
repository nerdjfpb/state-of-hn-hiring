/**
 * The words on a card: a short title and one line under it.
 *
 * How they are written (the same rules as the rest of the site's words):
 *   - the title names the subject in the reader's words, in five words or so;
 *   - the line says what is counted, in one sentence of at most 12 words;
 *   - no instructions ("pick", "hover", "see below"): a card explains itself;
 *   - plain verbs and whole numbers; nothing a chart does not show.
 *
 * How a number is worked out is the metric's own `about` text, written beside
 * its SQL in db/metrics. A card does not show it.
 *
 * A card that shows one part of a metric passes its own title and line.
 *
 * The cards of the overview are the one exception to the first rule: their
 * title is the finding of the chart ("Hiring slowed sharply after June"),
 * worked out from the data in findings.ts, and their line says what is counted.
 */
import type { MetricId } from "../metrics/files";

export const CARD_COPY: Record<MetricId, { title: string; line: string }> = {
  "monthly-volume": { title: "Job posts and roles by month", line: "The size of each monthly thread." },
  "companies-new-and-returning": { title: "New and returning companies", line: "Of each month's companies, how many had posted before." },
  "roles-new-and-carried-over": { title: "Roles still listed a month later", line: "Same company, same title, in the next thread too." },
  "month-over-month-companies": { title: "Companies that came and went", line: "Who appeared, stayed and dropped against the month before." },
  "month-over-month-technologies": { title: "Technologies that moved most", line: "Change in share of job posts, in percentage points." },
  "thread-fill": { title: "How fast a thread fills", line: "Share of a thread's job posts that are in by each day." },
  "year-over-year": { title: "This year against last year", line: "Each month beside the same month a year earlier." },
  seasonality: { title: "Slow months, busy months", line: "How each month usually compares with its year's average, since 2012." },
  "thread-sizes": { title: "Every thread since 2011", line: "Top-level comments in each monthly thread." },
  "companies-back-after-a-year": { title: "Who came back", line: "Companies from last year's threads that posted again." },
  "roles-back-after-a-year": { title: "Same role, one year on", line: "Same company, same title, same month, a year apart." },
  "work-mode": { title: "Remote, hybrid, on site", line: "Share of roles. A role can offer more than one." },
  "remote-scope": { title: "Remote from anywhere", line: "Remote roles, by where you can live." },
  "remote-regions": { title: "Remote, but only from here", line: "Places named by limited remote roles. A role can name several." },
  "top-countries": { title: "Top countries", line: "Share of all roles tied to a place in each country." },
  "top-cities": { title: "Top cities", line: "Share of all roles tied to each city, as posts name it." },
  "visa-sponsorship": { title: "Visa sponsorship", line: "Roles that offer a visa, or rule it out." },
  "salary-transparency": { title: "Roles that show the pay", line: "Share of each month's roles that name a salary." },
  "salary-over-time": { title: "Median pay by quarter", line: "US dollars a year, by when the role was posted." },
  "salary-by-role-family": { title: "Pay by role", line: "Median and middle half of salaries, US dollars a year." },
  "salary-by-seniority": { title: "Pay by level", line: "Median and middle half of salaries, US dollars a year." },
  "salary-by-scope": { title: "Pay by work mode", line: "Median and middle half of salaries, US dollars a year." },
  "salary-by-country": { title: "Pay by country", line: "Roles tied to a place in each country, US dollars." },
  "salary-by-technology": { title: "Pay by technology", line: "Roles that name each technology: median and middle half." },
  "top-technologies": { title: "The most wanted technologies", line: "Share of job posts that name each technology." },
  "technology-trend": { title: "Technologies over time", line: "Share of each month's job posts that name a technology." },
  "technology-momentum": { title: "Rising and falling technologies", line: "Share of job posts: newest 6 months against the 6 before." },
  "technology-pairs": { title: "Common pairs", line: "Technologies named for the same role, counted in job posts." },
  "technology-partners": { title: "Named together", line: "What else the same job posts ask for." },
  "technology-breadth": { title: "Technologies per job post", line: "How many technologies a job post names." },
  "ai-building-blocks": { title: "AI building blocks", line: "Share of job posts that name each one." },
  "ai-signal-profile": { title: "Pay and remote work in AI roles", line: "Median pay and remote share, by kind of AI role." },
  "technology-pairs-by-stage": { title: "Pairs by company stage", line: "The most common pairs at each funding stage." },
  "ai-signal": { title: "How much AI is in the role", line: "Share of roles that are applied AI or core ML." },
  "ai-tool-use": { title: "AI tools in job posts", line: "Posts that expect AI coding tools, or say the team uses them." },
  "ai-signal-technologies": { title: "The stack of each kind of AI role", line: "Technologies named most in job posts with each kind of role." },
  seniority: { title: "Roles by level", line: "Share of roles at each level." },
  "funding-stage": { title: "Hiring by company stage", line: "Job posts by the funding stage the post states." },
  industry: { title: "Hiring by industry", line: "Job posts by what the company does." },
  "company-repeat-posts": { title: "Companies that keep posting", line: "Every company that posted in two or more months." },
  "company-timeline": { title: "Company hiring timeline", line: "One company, month by month." },

  // Fun facts: the page gives each card its finding as a title; these are the plain names.
  "post-words": { title: "Words in the job posts", line: "Share of job posts that contain each word." },
  "pay-range-tops": { title: "The top of the pay ranges", line: "Roles by the highest pay figure their post names." },
  "experience-asked": { title: "Years of experience asked for", line: "Roles by the least number of years they ask for." },
  "post-length": { title: "The length of a job post", line: "Median length of a job post, in words." },
  "how-to-apply": { title: "How a job post asks you to apply", line: "Job posts by the way to apply they give." },

  // Skill gap: the rows a stack is checked against. The page gives each of its cards a title of its own.
  "skill-roles": { title: "Roles and their technologies", line: "Each role that names a technology, with its year and pay." },
};
