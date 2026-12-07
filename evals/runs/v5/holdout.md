# Model comparison, prompt v5

Made by `pnpm eval:compare` on 2026-12-05. Held-out posts. Same prompt and same posts for every run. A run is named after its model and its effort setting (how much the model thinks before it answers).

## Summary: one row per run

| Run                  | Usable | Bars met | Wrong values | Posts fully right | Thinking tokens a post | Seconds a post | Cost of run | Backfill, 7,323 posts, batch |
|----------------------|-------:|---------:|-------------:|------------------:|-----------------------:|---------------:|------------:|-----------------------------:|
| opus-5-5.low.holdout |  16/16 |   7 of 8 |           13 |           9 of 16 |                      0 |            3.9 |      $0.683 |                      $156.30 |

"Wrong values" counts every field value that differs from the label. "Posts fully right" are posts with no wrong value at all. Costs are API list prices for the tokens each run used; the backfill column takes the batch discount (half price) and no caching. These runs cost $0.683 together.

## Fields with a pass bar: one row per run

| Run                  | is_job_post (95%) | company_stack (80%) | roles (90%) | role_family (90%) | work_modes (90%) | salary (90%) | stack_required (80%) | ai_signal (90%) |
|----------------------|------------------:|--------------------:|------------:|------------------:|-----------------:|-------------:|---------------------:|----------------:|
| opus-5-5.low.holdout |            100.0% |              0.0% ! |       97.0% |             96.9% |           100.0% |       100.0% |                89.1% |          100.0% |

The bar is in brackets. `!` marks a score below its bar. Role fields are scored on paired roles only; missed and extra roles are in the `roles` column.

## Every number: cost and size

|                              | opus-5-5.low.holdout |
|------------------------------|---------------------:|
| Posts run                    |                   16 |
| Usable outputs               |                16/16 |
| Fields at or above the bar   |               7 of 8 |
| Wrong values                 |                   13 |
| Posts with nothing wrong     |                    9 |
| Input tokens a post          |                7,494 |
| Output tokens a post         |                  636 |
| of which thinking            |                    0 |
| Cost of this run             |               $0.683 |
| Cost per 1,000 posts         |               $42.69 |
| Backfill, 7,323 posts, batch |              $156.30 |
| Seconds a post (median)      |                  3.9 |

## Every number: score per field

| Field                      | Scored on | Bar | opus-5-5.low.holdout |
|----------------------------|----------:|----:|---------------------:|
| is_job_post                |  accuracy | 95% |               100.0% |
| company.name               |  accuracy |   – |               100.0% |
| company.url                |        f1 |   – |               100.0% |
| company.industry           |  accuracy |   – |                93.8% |
| funding_stage              |        f1 |   – |               100.0% |
| yc_batch                   |        f1 |   – |               100.0% |
| profitable_stated          |        f1 |   – |               100.0% |
| contact_type               |  accuracy |   – |                93.8% |
| ai_tool_use                |        f1 |   – |               100.0% |
| company_stack              |        f1 | 80% |               0.0% ! |
| roles                      |        f1 | 90% |                97.0% |
| roles.title                |  accuracy |   – |                96.9% |
| roles.role_family          |  accuracy | 90% |                96.9% |
| roles.seniority            |        f1 |   – |               100.0% |
| roles.employment_types     |        f1 |   – |               100.0% |
| roles.years_experience_min |        f1 |   – |               100.0% |
| roles.work_modes           |        f1 | 90% |               100.0% |
| roles.locations            |        f1 |   – |                98.8% |
| roles.remote_scope         |        f1 |   – |               100.0% |
| roles.remote_regions       |        f1 |   – |               100.0% |
| roles.timezone_requirement |        f1 |   – |               100.0% |
| roles.visa_sponsorship     |        f1 |   – |               100.0% |
| roles.salary               |        f1 | 90% |               100.0% |
| roles.equity_mentioned     |        f1 |   – |               100.0% |
| roles.bonus_mentioned      |        f1 |   – |               100.0% |
| roles.stack_required       |        f1 | 80% |                89.1% |
| roles.stack_nice_to_have   |        f1 |   – |                    – |
| roles.ai_signal            |  accuracy | 90% |               100.0% |
