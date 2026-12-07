# Model comparison, prompt v2

Made by `pnpm eval:compare` on 2026-12-05. Tuning posts. Same prompt, same posts and the same effort setting for every model, unless the column name says otherwise.

## Cost and size

|                              | haiku-5-5.low | sonnet-5-5.low |
|------------------------------|--------------:|---------------:|
| Posts run                    |            34 |             34 |
| Usable outputs               |         34/34 |          34/34 |
| Fields at or above the bar   |        5 of 8 |         8 of 8 |
| Input tokens a post          |         6,741 |          6,741 |
| Output tokens a post         |           623 |            522 |
| of which thinking            |            98 |              0 |
| Cost of this run             |        $0.034 |         $0.636 |
| Cost per 1,000 posts         |        $0.985 |         $18.70 |
| Backfill, 7,323 posts, batch |         $3.61 |         $68.47 |
| Seconds a post (median)      |           2.6 |            3.1 |

Costs are API list prices for the tokens each run used. The backfill row takes the batch discount (half price) and no caching.

## Score per field

| Field                      | Scored on | Bar | haiku-5-5.low | sonnet-5-5.low |
|----------------------------|----------:|----:|--------------:|---------------:|
| is_job_post                |  accuracy | 95% |        100.0% |         100.0% |
| company.name               |  accuracy |   – |         91.2% |          94.1% |
| company.url                |        f1 |   – |         90.9% |          94.4% |
| company.industry           |  accuracy |   – |         70.6% |          91.2% |
| funding_stage              |        f1 |   – |        100.0% |         100.0% |
| yc_batch                   |        f1 |   – |        100.0% |         100.0% |
| profitable_stated          |        f1 |   – |        100.0% |         100.0% |
| contact_type               |  accuracy |   – |        100.0% |         100.0% |
| company_stack              |        f1 | 80% |       59.5% ! |         100.0% |
| roles                      |        f1 | 90% |         99.1% |         100.0% |
| roles.title                |  accuracy |   – |         98.3% |          98.3% |
| roles.role_family          |  accuracy | 90% |       89.7% ! |          91.4% |
| roles.seniority            |        f1 |   – |        100.0% |         100.0% |
| roles.employment_types     |        f1 |   – |         99.1% |         100.0% |
| roles.years_experience_min |        f1 |   – |        100.0% |         100.0% |
| roles.work_modes           |        f1 | 90% |         95.8% |         100.0% |
| roles.locations            |        f1 |   – |         93.3% |          92.1% |
| roles.remote_scope         |        f1 |   – |         94.1% |         100.0% |
| roles.remote_regions       |        f1 |   – |         97.7% |          97.6% |
| roles.timezone_requirement |        f1 |   – |        100.0% |         100.0% |
| roles.visa_sponsorship     |        f1 |   – |        100.0% |         100.0% |
| roles.salary               |        f1 | 90% |        100.0% |          92.9% |
| roles.equity_mentioned     |        f1 |   – |         93.3% |         100.0% |
| roles.bonus_mentioned      |        f1 |   – |        100.0% |         100.0% |
| roles.stack_required       |        f1 | 80% |         87.9% |          99.1% |
| roles.stack_nice_to_have   |        f1 |   – |         96.3% |         100.0% |
| roles.ai_signal            |  accuracy | 90% |       75.9% ! |          93.1% |

`!` marks a score below its bar. Role fields are scored on paired roles only; missed and extra roles are in the `roles` row.
