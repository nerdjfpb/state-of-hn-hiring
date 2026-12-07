# Labelling rules

How to fill in `expected` for a post in `ground-truth.json`. The field list and allowed values are in `src/lib/extraction/schema.ts`. When a case is unclear, add a rule here so the next one is labelled the same way.

These rules were drafted with the first 10 posts, revised after the first review round (schema 0.2.0) and again after the second batch (schema 0.3.0). After the first model round (2026-12-05) seven rulings were added, on the cases where all four models disagreed with the label. A label is changed only when a rule says so, never because a model disagrees.

## How to check a case

1. Run `pnpm dev` and open `http://localhost:3000/dev/labels`. Pick a post under "To review".
2. Read the post before showing the draft label.
3. Compare each field with the post. Fix anything wrong.
4. Read the judgement calls at the top of the label: they list what was a close call in that draft.
5. Click "Save and mark verified". The page will not save a label the schema does not allow.

By hand instead: edit `ground-truth.json` beside `posts.md`, set `"status": "verified"`, and run `pnpm eval:check`.

## General

- **Label what the post says.** Do not use outside knowledge about the company.
- **Post text only.** Do not open linked job descriptions: links go dead, and the model only sees the post. A post that is mostly links gets mostly empty role fields.
- **Not stated** is an empty array `[]`, `null`, or `"not_stated"`, depending on the field.
- **Agreed defaults.** Five fields are filled in when the post is silent. Each rule is in its section below.
  - Employment type: `full_time`.
  - Work mode when a city is given with no remote, hybrid or onsite word: `onsite`.
  - Remote with no region named: the country the post gives for the company or the role; `not_stated` if it gives none.
  - Salary with no currency: the currency of the one country the role is tied to.
  - Company name when only a URL is written: the domain, with dots as spaces.
- **Not a job post** (a question, a meta comment, someone looking for work): `is_job_post` is `false`, `roles` is `[]`, and everything else stays empty.

## Company

- **name:** as written, without the batch or URL: `PermitFlow`, not `PermitFlow (YC W22)`.
  - If no name is written but a company URL is, use the domain with dots as spaces and a capital first letter: `https://huq.io/` is `Huq io`.
  - If neither is written, `null`.
  - **A recruiter hiring for a client:** use the client's name if the post gives it, otherwise the recruiter's name as written. `industry`, `funding_stage` and the description describe the client, the company that is hiring.
- **url:** only if the company's own site is written in the post. A jobs page or an application link on the company's own domain counts, even when it is the only link. Job-board links and email domains do not count.
- **description:** one line on what the company does, in your own words. `null` if the post does not say. Not scored.
- **industry:** the closest value in the list; `other` if none fits; `not_stated` if the post does not say what the company does. Use `ai_ml` only when AI itself is what the company sells, to any kind of customer: a model lab, an AI platform, AI training data. A company that builds AI for one field takes that field: an AI agent for private equity is `fintech`, an AI writing tool for authors is `media_gaming_entertainment`.
- **funding_stage:** a stage the post names ("Series A", "seed", "publicly traded", "bootstrapped"). "Very early stage" or "no funding yet" is `pre_seed`. "Backed by investors" with no stage is `not_stated`.
- **yc_batch:** season letter and two-digit year: `W22`, `S19`.
- **contact_type:** `direct_email` if any email address of the company is given, for applying or for questions (including `name [at] domain` spellings). `application_link` for an ATS, form or careers page. `both` if the post has both.
- **company_stack:** technologies given for the whole company in a post with more than one role ("our stack is ..."). Named technologies only.

## Roles

- **One role per listed opening.** Do not merge titles that look alike: two links are two roles, even when the titles match.
- **title:** copied as the post writes it. Do not add or remove words.
- **role_family:** the family of the day-to-day work.
  - `software_general` when the title is just "Software Engineer" or "Developer" with no specialisation.
  - Only a title and a link: go by the main words of the title, not by a team name after a dash. Systems or low-level engineering with no other detail is `software_general`; there is no family for it.
  - `product` means product management, not "product engineer".
  - Engineering Manager and Team Lead are `engineering_management`: manager titles and roles that are mostly people management.
  - "Lead Engineer", "Lead Software Engineer" and similar are engineers, not managers. Label the family by the work, like any engineer title: `full_stack` when the stack covers front end and back end, `software_general` when the work is not clear. Seniority is still `lead_manager`.
- **seniority:** every level the title or text names. "Senior/Staff" is `["senior", "staff_plus"]`.
  - "Head of", "Manager" and any "Lead" title are `lead_manager`.
  - Only a level that is written counts: "Senior", "Staff", "Junior", "Early Career", "Intern". Requirements and years of experience do not set a level, because they can be read two ways. Years go in `years_experience_min`.
  - Words like "talented" or "highly skilled" on their own are not levels. When in doubt, leave it `[]`.
- **employment_types:** what is written. If the post names none, use `["full_time"]`.
- **years_experience_min:** the lowest number of years asked for; `null` if none.

## Location and remote

- **work_modes:** every mode offered: `remote`, `hybrid`, `onsite`.
  - A city joined to "Remote" as a choice ("Chicago, IL / Remote", "NYC or Remote") offers both: `remote` and `onsite`.
  - A city in its own header field next to a REMOTE field ("Waterloo, ON | REMOTE (Canada)") is where the company is: `remote` only, with the city in `locations`.
  - A city with no remote, hybrid or onsite word anywhere ("NYC", "Berlin") is `onsite`. No city and no mode word: leave it `[]`.
  - "Hybrid" alone covers the time in the office: "on-site hybrid" is `hybrid` only. `onsite` is for a role that is fully in the office.
- **locations:** offices or cities the role is tied to. Write the city's plain name in full, without state or province: `Vancouver`, not `Vancouver, BC`; `New York`, not `NYC`. Add the country code when the city makes it certain (San Francisco is `US`).
- **remote_scope:** set only when `remote` is offered. Work down this list and stop at the first that fits.
  1. `worldwide`: the post says anywhere, global or worldwide. "US | REMOTE (anywhere)" is worldwide, with `US` in `locations`.
  2. `restricted`: the post requires a country or region ("US only", "must be based in Canada"). Put the places in `remote_regions`.
  3. `restricted` to the company's country: the post names no region, but names a city or country for the company or the role ("Chicago, IL / Remote" is remote from `US`).
  4. `not_stated`: the post says remote and names no region and no location at all.
- **A time-zone preference is not a place.** "US/UK time zones preferred" goes in `timezone_requirement` and does not set the scope.
- **Only places written in the post count** as a clue: not email or web domains, not a currency, not where a founder used to work.
- **remote_regions:** two-letter country codes (`US`, `CA`, `GB`), `EU`, or a region name from the schema list (`EUROPE`, `LATAM`, ...).
- **visa_sponsorship:** `yes` or `no` only if the post says so. "Must be based in X" says nothing about visas.

## Salary

- **salary** is `null` when no pay is given.
- **Numbers in full:** `$125K` is `125000`.
- **"Up to X"** has `max` only. **"From X"** or **"X+"** has `min` only. **One figure** ("£80k") is both `min` and `max`.
- **Two ranges in two currencies** ("$185K–$220K USD / $155K–$185K CAD"): keep the USD range. If neither is in USD, keep the first one listed.
- **currency:** a bare `$` is `USD`. Otherwise use the code the post gives (`CAD`, `GBP` for £, `EUR` for €). With no symbol or code, use the currency of the country the role is tied to when there is exactly one ("US only" is `USD`); otherwise `null`.
- **period:** `year` unless the post says monthly, daily or hourly.
- **Base pay only.** Leave bonuses, commission and performance pay out of the numbers.
- **equity_mentioned:** `true` if the post mentions equity, options or a percentage stake ("+ 2%").
- **bonus_mentioned:** `true` if the post mentions a bonus, commission, performance pay or profit share. This is separate from equity.

## Tech stack

- **Named technologies only:** languages, frameworks, databases, platforms, tools. A phrase such as "a modern JS framework" names none.
- **Write the common name:** `PostgreSQL`, `Node.js`, `React`. Aliases are mapped later, in normalisation.
- **Expand acronyms and short forms:** MERN is MongoDB, Express, React, Node.js. TS is TypeScript. The stack name itself is not stored.
- **Generic "cloud"** is `Cloud`. A named provider (AWS, GCP, Azure) replaces it.
- **AI building blocks:** four count as technologies when the post names them in a role's title, duties or requirements: `RAG`, `MCP`, `AI Agents` (agents or agentic work) and `Evals` (evals or eval suites). A line that only says what the company sells ("we build AI agents for farms") names none. Coding with the help of an agent ("agentic coding skills") is tool use, so it goes in `ai_tool_use`, not here. Other AI words (LLMs, machine learning, prompt engineering) are not technologies: `ai_signal` covers them. Named AI products (OpenAI, LangChain, Claude Code) are tools, so they were always in.
- **stack_required:** technologies named for that role.
- **stack_nice_to_have:** technologies marked as a bonus, a plus or nice to have.
- **nice_to_have_skills:** extras marked as a bonus that are not technologies ("3D graphics", "building science"). Short phrases, copied from the post. Not scored.
- **One role in the post:** a "Stack:" line describes that role. Put it in `stack_required` and leave `company_stack` empty.
- **Several roles in the post:** a shared stack line goes in `company_stack`, not on each role.

## AI signal

One value per role, judged by what the post says about that role.

- `applied_ai`: the role builds with LLMs, agents or AI APIs.
- `core_ml`: the role trains models, does ML research or builds ML infrastructure.
- `ai_product_only`: the company or product is described as AI, but this role is not described as AI work. Making training data or tests for AI, without building or training models, belongs here too.
- `none`: the post does not mention AI.

## AI tools at work

`ai_tool_use` is one value for the whole post: does it talk about using AI tools to do the job (coding assistants, coding agents, chat assistants)? It is about **how the work is done**. What the company sells and what a role builds do not count: `ai_signal` covers those.

Ask: who is the sentence about?

- `required`: the candidate. It is in the requirements, or the post says "you" will work this way ("we expect you to ship with Cursor", "strong agentic coding skills").
- `mentioned`: the team ("we use Claude Code daily"), or the post marks it as welcome, optional or a plus.
- `not_stated`: nothing about using AI tools to do the job. "We're building Cursor for doctors" describes a product, so it is `not_stated`.

A post with both kinds of sentence is `required`.
