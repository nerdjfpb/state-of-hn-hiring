# Scoring rules

How a model run is graded against the labels in `ground-truth.json`. The code is in `src/lib/eval/scoring.ts`.

These rules and pass bars were agreed on 2026-12-05, before the first model run. A bar is not moved after seeing results; if one has to change, the reason and the date are written in this file.

## Commands

Make a run (this calls the API and spends credit), then compare the runs:

```bash
pnpm eval:run --model all --dry-run
```

```bash
pnpm eval:run --model all
```

```bash
pnpm eval:compare
```

Score one run in detail:

```bash
pnpm eval:score <run-file.json>
```

```bash
pnpm eval:score <run-file.json> --details
```

```bash
pnpm test
```

- `eval:run` sends the tuning posts to one model (`haiku`, `sonnet`, `opus`, `fable`) or to all four, with the same prompt and effort setting, and saves a run file per model in `evals/runs/<prompt version>/`. `--dry-run` sends nothing and prints a rough cost. `--limit 3` runs three posts as a cheap check. `--resume` runs again only the posts that failed.
- `--effort low|medium|high|xhigh|max` sets how much the model thinks before it answers (default `low`). Each effort level gets its own run file. At `max` a model can use the whole 16,000-token limit for thinking, and the answer is cut off: `--resume --max-tokens 64000` runs only those posts again with more room. The tokens of the failed first attempt stay in the cost.
- `--cache 5m` (or `1h`) marks the shared prompt as cacheable, so every request after the first re-reads it at a fraction of the input price. It is off by default: use it to measure caching, with `--concurrency 1 --tag <name>`, and keep such runs out of the comparison folders.
- `pnpm eval:leaks` lists the prompt's quoted examples that appear word for word in an eval post. Run it after every prompt change and before `eval:run`: an example copied from a held-out post gives the model the answer to a post it should meet unprepared.
- `eval:compare` scores every run file in that folder and writes `comparison.md` beside them. Two tables have one row per run and are the ones to read: a summary (bars met, wrong values, posts fully right, thinking, seconds, cost, backfill estimate) and the eight fields with a pass bar. Two more have one column per run and hold every number. Given run files from two prompt versions, it names each run with its version.
- `eval:run --field-check ai-tools` runs the extra posts of `evals/field-checks/ai-tools.json` in place of the eval posts, and `pnpm eval:field ai-tools` scores them (add `--details` for each miss). A field check is a small set of posts labelled on one or two fields only. It exists because no tuning post states `ai_tool_use`, so the eval posts cannot measure it. Its posts are never in `ground-truth.json`.
- With no flag, only the **tuning cases** are scored. `--holdout` scores the held-out cases; `--all` scores both.
- `--details` lists every mismatch: the case, the field, the label and the model's answer.
- `--strict` fails on a missed bar even when there are fewer than 40 cases.
- `--include-drafts` also scores cases that are not yet verified.
- `pnpm test` checks the scorer itself on cases where the right score is known.

A run file holds one model's answers: `model`, `prompt_version`, `schema_version`, `created_at`, `effort`, `split`, and `predictions` (a list of `{ id, output }`, each with the tokens used and the time taken). Its shape is defined in `scripts/lib/eval-run.ts`.

## Tuning cases and held-out cases

The 50 posts are split once, by `pnpm eval:split --assign`: 34 to tune on and 16 held out.

- **Tuning cases** are scored after every prompt change. Their mistakes are read and the prompt is fixed for them.
- **Held-out cases** are scored only at the end. Nobody reads their mistakes while tuning, so their score shows how the prompt does on posts it was not fitted to.
- **How they were picked:** by a rule, not by hand. Within each group (random posts, chosen job posts, non-job comments), cases are ordered by a hash of their id and the first 30% are held out. The code is `src/lib/eval/split.ts`.
- **Reading the two scores:** a held-out score close to the tuning score means the prompt generalises. A much lower one means it was fitted to the tuning posts.
- **Limit:** 16 posts is a small sample; one wrong post moves a post-level score by 6 points. The pass bars are therefore enforced on `--all` (50 posts), and the held-out table is read beside it as a check.

## The five rules

1. **One score per field.** There is no overall number. A single number hides which field is wrong, and the field is what gets fixed in the prompt.
2. **Empty answers earn no credit on F1.** Most posts give no salary, no YC batch and no visa line. A model that answers "nothing" every time would look accurate. So each field reports two things:
   - **Accuracy:** matches out of all comparisons, where empty = empty counts as a match.
   - **Precision, recall and F1:** counted on non-empty values only. Precision falls when the model invents a value. Recall falls when it misses one. F1 combines the two.
3. **Roles are paired before they are scored.** Titles are compared by the words they share, after spelling out abbreviations ("Sr. Backend Eng" pairs with "Senior Backend Engineer"). Each role pairs at most once. A post with one role on each side pairs directly. Missed and extra roles are scored in their own row, `roles`; the other role fields are scored on paired roles only.
4. **Technology names go through the alias map first.** "Postgres" and "PostgreSQL" are the same answer. The map is in `src/lib/normalize/technology.ts`.
5. **Small sets give rough scores.** With 10 posts, one wrong answer moves a post-level score by 10 points. The bars are a guide until the set has 40 cases, and enforced from then on.

Example of rule 2, from a test model that fills in nothing, scored on the first 10 posts:

| Field | Accuracy | F1 |
|---|---|---|
| `yc_batch` | 80.0% | 0.0% |
| `roles.visa_sponsorship` | 85.7% | 0.0% |
| `is_job_post` | 90.0% | 0.0% (no non-job comment caught) |

## Pass bars

| Field | Scored on | Bar |
|---|---|---|
| `is_job_post` | accuracy | 95% |
| `roles` (pairing) | F1 | 90% |
| `roles.role_family` | accuracy | 90% |
| `roles.work_modes` | F1 | 90% |
| `roles.salary` | F1 | 90% |
| `roles.ai_signal` | accuracy | 90% |
| `roles.stack_required` | F1 | 80% |
| `company_stack` | F1 | 80% |

Every other field is reported without a bar. `pnpm test` fails if a bar in the code differs from this table.

## How each field is compared

| Field | Comparison | Counts as empty |
|---|---|---|
| `is_job_post` | exact | `true` (so F1 measures how well non-job comments are caught) |
| `company.name` | ignores case and punctuation | `null` |
| `company.url` | domain only | `null` |
| `company.industry`, `contact_type`, `funding_stage`, `roles.visa_sponsorship` | exact | `not_stated` |
| `ai_tool_use` | exact; scored on F1, because most posts say nothing | `not_stated` |
| `yc_batch`, `roles.years_experience_min` | exact | `null` |
| `roles.remote_scope` | exact | `null` and `not_stated` (so guessing a scope the post does not give counts as invented) |
| `profitable_stated`, `roles.equity_mentioned`, `roles.bonus_mentioned` | exact | `false` |
| `roles.title` | same words after spelling out abbreviations | never |
| `roles.role_family` | exact | never |
| `roles.ai_signal` | exact | `none` |
| `roles.salary` | min, max, currency and period must all match | `null` |
| `roles.timezone_requirement` | only whether one is given | `null` |
| `roles.seniority`, `roles.employment_types`, `roles.work_modes`, `roles.remote_regions` | item by item | – |
| `roles.locations` | item by item; city and country must both match, ignoring case and accents | – |
| `company_stack`, `roles.stack_required`, `roles.stack_nice_to_have` | item by item, after the alias map | – |

Not scored: `company.description` and `roles.nice_to_have_skills`.

An output the schema rejects, or a missing output, counts as wrong on every field for that post. The report lists these separately.

## Reading the report

- **Scored on / Score / Bar / Result:** the metric the bar applies to, its value, and `pass` or `BELOW`.
- **Compared:** how many comparisons were made (posts, or paired roles).
- **Labelled:** how many non-empty values the labels hold. This is what recall is measured over. A score built on 2 labelled values means little.
- **–** means there was nothing to measure. A run made before a field was added to the schema also shows **–** on that field: it was never asked for it.

## Known limits

- **Many-role posts weigh more.** Role scores are pooled over all roles, so a post with nine roles counts nine times.
- **`is_job_post` accuracy can flatter.** Most comments are job posts, so "always yes" scores high on a random sample. Watch its recall, and keep enough non-job comments in the set.
- **Thin fields at 50 posts.** "Worldwide" is stated for one role, the `data` and `product` role families have one role each, and two roles are junior. Scores on those are noisy.
- **The labels were drafted by a Claude model** (Fable 5.2) and then checked by hand. A checked draft still leans towards how that model reads a post, so scores for Claude models, and for Fable most of all, are somewhat flattered.
- **Pairing is by title only.** Two different roles with near-identical titles can pair with each other's answer.
