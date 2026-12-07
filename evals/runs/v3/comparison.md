# Model comparison, prompt v3

Made by `pnpm eval:compare` on 2026-12-05. Tuning posts. Same prompt, same posts and the same effort setting for every model, unless the column name says otherwise.

## Cost and size

|                              | haiku-5-5.low | sonnet-5-5.low |
|------------------------------|--------------:|---------------:|
| Posts run                    |            34 |             34 |
| Usable outputs               |         34/34 |          34/34 |
| Fields at or above the bar   |        6 of 8 |         8 of 8 |
| Input tokens a post          |         6,742 |          6,742 |
| Output tokens a post         |           565 |            524 |
| of which thinking            |            53 |              0 |
| Cost of this run             |        $0.033 |         $0.636 |
| Cost per 1,000 posts         |        $0.957 |         $18.72 |
| Backfill, 7,323 posts, batch |         $3.50 |         $68.54 |
| Seconds a post (median)      |           2.4 |            3.1 |

Costs are API list prices for the tokens each run used. The backfill row takes the batch discount (half price) and no caching.

## Score per field

| Field                      | Scored on | Bar | haiku-5-5.low | sonnet-5-5.low |
|----------------------------|----------:|----:|--------------:|---------------:|
| is_job_post                |  accuracy | 95% |        100.0% |         100.0% |
| company.name               |  accuracy |   – |         91.2% |          94.1% |
| company.url                |        f1 |   – |         94.1% |          94.4% |
| company.industry           |  accuracy |   – |         70.6% |          88.2% |
| funding_stage              |        f1 |   – |        100.0% |         100.0% |
| yc_batch                   |        f1 |   – |        100.0% |         100.0% |
| profitable_stated          |        f1 |   – |        100.0% |         100.0% |
| contact_type               |  accuracy |   – |        100.0% |         100.0% |
| company_stack              |        f1 | 80% |         91.7% |         100.0% |
| roles                      |        f1 | 90% |         99.1% |         100.0% |
| roles.title                |  accuracy |   – |         96.5% |          96.6% |
| roles.role_family          |  accuracy | 90% |       86.0% ! |          91.4% |
| roles.seniority            |        f1 |   – |        100.0% |         100.0% |
| roles.employment_types     |        f1 |   – |        100.0% |         100.0% |
| roles.years_experience_min |        f1 |   – |        100.0% |         100.0% |
| roles.work_modes           |        f1 | 90% |         99.2% |         100.0% |
| roles.locations            |        f1 |   – |        100.0% |          90.9% |
| roles.remote_scope         |        f1 |   – |        100.0% |         100.0% |
| roles.remote_regions       |        f1 |   – |        100.0% |         100.0% |
| roles.timezone_requirement |        f1 |   – |        100.0% |         100.0% |
| roles.visa_sponsorship     |        f1 |   – |        100.0% |         100.0% |
| roles.salary               |        f1 | 90% |        100.0% |         100.0% |
| roles.equity_mentioned     |        f1 |   – |        100.0% |         100.0% |
| roles.bonus_mentioned      |        f1 |   – |        100.0% |         100.0% |
| roles.stack_required       |        f1 | 80% |         93.2% |          98.1% |
| roles.stack_nice_to_have   |        f1 |   – |         96.3% |          96.3% |
| roles.ai_signal            |  accuracy | 90% |       70.2% ! |          94.8% |

`!` marks a score below its bar. Role fields are scored on paired roles only; missed and extra roles are in the `roles` row.
