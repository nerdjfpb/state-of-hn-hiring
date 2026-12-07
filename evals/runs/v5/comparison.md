# Model comparison, prompt v5

Made by `pnpm eval:compare` on 2026-12-05. Tuning posts. Same prompt and same posts for every run. A run is named after its model and its effort setting (how much the model thinks before it answers).

## Summary: one row per run

| Run              | Usable | Bars met | Wrong values | Posts fully right | Thinking tokens a post | Seconds a post | Cost of run | Backfill, 7,323 posts, batch |
|------------------|-------:|---------:|-------------:|------------------:|-----------------------:|---------------:|------------:|-----------------------------:|
| haiku-5-5.medium |  34/34 |   6 of 8 |           30 |          15 of 34 |                    984 |            7.4 |      $0.051 |                        $5.51 |
| opus-5-5.low     |  34/34 |   7 of 8 |           10 |          25 of 34 |                      0 |            4.4 |       $1.37 |                      $147.95 |

"Wrong values" counts every field value that differs from the label. "Posts fully right" are posts with no wrong value at all. Costs are API list prices for the tokens each run used; the backfill column takes the batch discount (half price) and no caching. These runs cost $1.42 together.

## Fields with a pass bar: one row per run

| Run              | is_job_post (95%) | company_stack (80%) | roles (90%) | role_family (90%) | work_modes (90%) | salary (90%) | stack_required (80%) | ai_signal (90%) |
|------------------|------------------:|--------------------:|------------:|------------------:|-----------------:|-------------:|---------------------:|----------------:|
| haiku-5-5.medium |            100.0% |             78.6% ! |       99.1% |           86.2% ! |            99.2% |       100.0% |                92.6% |           96.6% |
| opus-5-5.low     |            100.0% |             73.3% ! |      100.0% |             91.4% |           100.0% |       100.0% |                99.5% |           98.3% |

The bar is in brackets. `!` marks a score below its bar. Role fields are scored on paired roles only; missed and extra roles are in the `roles` column.

## Every number: cost and size

|                              | haiku-5-5.medium | opus-5-5.low |
|------------------------------|-----------------:|-------------:|
| Posts run                    |               34 |           34 |
| Usable outputs               |            34/34 |        34/34 |
| Fields at or above the bar   |           6 of 8 |       7 of 8 |
| Wrong values                 |               30 |           10 |
| Posts with nothing wrong     |               15 |           25 |
| Input tokens a post          |            7,420 |        7,420 |
| Output tokens a post         |            1,525 |          536 |
| of which thinking            |              984 |            0 |
| Cost of this run             |           $0.051 |        $1.37 |
| Cost per 1,000 posts         |            $1.50 |       $40.41 |
| Backfill, 7,323 posts, batch |            $5.51 |      $147.95 |
| Seconds a post (median)      |              7.4 |          4.4 |

## Every number: score per field

| Field                      | Scored on | Bar | haiku-5-5.medium | opus-5-5.low |
|----------------------------|----------:|----:|-----------------:|-------------:|
| is_job_post                |  accuracy | 95% |           100.0% |       100.0% |
| company.name               |  accuracy |   – |            97.1% |       100.0% |
| company.url                |        f1 |   – |           100.0% |       100.0% |
| company.industry           |  accuracy |   – |            88.2% |        97.1% |
| funding_stage              |        f1 |   – |           100.0% |       100.0% |
| yc_batch                   |        f1 |   – |           100.0% |       100.0% |
| profitable_stated          |        f1 |   – |           100.0% |       100.0% |
| contact_type               |  accuracy |   – |           100.0% |       100.0% |
| ai_tool_use                |        f1 |   – |                – |            – |
| company_stack              |        f1 | 80% |          78.6% ! |      73.3% ! |
| roles                      |        f1 | 90% |            99.1% |       100.0% |
| roles.title                |  accuracy |   – |            96.6% |       100.0% |
| roles.role_family          |  accuracy | 90% |          86.2% ! |        91.4% |
| roles.seniority            |        f1 |   – |           100.0% |       100.0% |
| roles.employment_types     |        f1 |   – |            99.1% |       100.0% |
| roles.years_experience_min |        f1 |   – |           100.0% |       100.0% |
| roles.work_modes           |        f1 | 90% |            99.2% |       100.0% |
| roles.locations            |        f1 |   – |            98.7% |       100.0% |
| roles.remote_scope         |        f1 |   – |           100.0% |       100.0% |
| roles.remote_regions       |        f1 |   – |           100.0% |       100.0% |
| roles.timezone_requirement |        f1 |   – |           100.0% |       100.0% |
| roles.visa_sponsorship     |        f1 |   – |           100.0% |       100.0% |
| roles.salary               |        f1 | 90% |           100.0% |       100.0% |
| roles.equity_mentioned     |        f1 |   – |            85.7% |       100.0% |
| roles.bonus_mentioned      |        f1 |   – |           100.0% |       100.0% |
| roles.stack_required       |        f1 | 80% |            92.6% |        99.5% |
| roles.stack_nice_to_have   |        f1 |   – |            96.3% |       100.0% |
| roles.ai_signal            |  accuracy | 90% |            96.6% |        98.3% |

Left out, because a held-out run covers other posts: `claude-opus-5-5.low.holdout.json`.
