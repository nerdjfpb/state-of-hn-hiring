# Model comparison, prompt v1

Made by `pnpm eval:compare` on 2026-12-05. Tuning posts. Same prompt, same posts and the same effort setting for every model, unless the column name says otherwise.

## Cost and size

|                              | haiku-5-5.low | sonnet-5-5.low | opus-5-5.low | fable-5-2.low |
|------------------------------|--------------:|---------------:|-------------:|--------------:|
| Posts run                    |            34 |             34 |           34 |            34 |
| Usable outputs               |         34/34 |          34/34 |        34/34 |         34/34 |
| Fields at or above the bar   |        6 of 8 |         7 of 8 |       7 of 8 |        7 of 8 |
| Input tokens a post          |         6,359 |          6,359 |        6,359 |         6,359 |
| Output tokens a post         |           587 |            524 |          520 |           524 |
| of which thinking            |            73 |              0 |            0 |             0 |
| Cost of this run             |        $0.032 |         $0.611 |        $1.22 |         $2.44 |
| Cost per 1,000 posts         |        $0.930 |         $17.96 |       $35.83 |        $71.82 |
| Backfill, 7,323 posts, batch |         $3.40 |         $65.76 |      $131.20 |       $262.96 |
| Seconds a post (median)      |           2.5 |            3.0 |          4.0 |           4.0 |

Costs are API list prices for the tokens each run used. The backfill row takes the batch discount (half price) and no caching.

## Score per field

| Field                      | Scored on | Bar | haiku-5-5.low | sonnet-5-5.low | opus-5-5.low | fable-5-2.low |
|----------------------------|----------:|----:|--------------:|---------------:|-------------:|--------------:|
| is_job_post                |  accuracy | 95% |        100.0% |         100.0% |       100.0% |        100.0% |
| company.name               |  accuracy |   – |         91.2% |          97.1% |       100.0% |        100.0% |
| company.url                |        f1 |   – |         75.9% |          94.4% |        94.1% |         97.1% |
| company.industry           |  accuracy |   – |         73.5% |          82.4% |        85.3% |         88.2% |
| funding_stage              |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| yc_batch                   |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| profitable_stated          |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| contact_type               |  accuracy |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| company_stack              |        f1 | 80% |       59.5% ! |         100.0% |      68.8% ! |       78.6% ! |
| roles                      |        f1 | 90% |         99.1% |         100.0% |       100.0% |        100.0% |
| roles.title                |  accuracy |   – |         94.7% |          96.6% |       100.0% |         98.3% |
| roles.role_family          |  accuracy | 90% |         91.2% |        87.9% ! |        91.4% |         96.6% |
| roles.seniority            |        f1 |   – |        100.0% |          98.0% |       100.0% |        100.0% |
| roles.employment_types     |        f1 |   – |         99.1% |         100.0% |       100.0% |        100.0% |
| roles.years_experience_min |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.work_modes           |        f1 | 90% |         95.0% |          99.2% |        99.2% |         99.2% |
| roles.locations            |        f1 |   – |         74.7% |          93.5% |        94.7% |         97.4% |
| roles.remote_scope         |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.remote_regions       |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.timezone_requirement |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.visa_sponsorship     |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.salary               |        f1 | 90% |        100.0% |         100.0% |       100.0% |         92.9% |
| roles.equity_mentioned     |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.bonus_mentioned      |        f1 |   – |        100.0% |         100.0% |       100.0% |        100.0% |
| roles.stack_required       |        f1 | 80% |         82.2% |          99.5% |        99.5% |         99.5% |
| roles.stack_nice_to_have   |        f1 |   – |         81.3% |         100.0% |       100.0% |        100.0% |
| roles.ai_signal            |  accuracy | 90% |       89.5% ! |          93.1% |        94.8% |         98.3% |

`!` marks a score below its bar. Role fields are scored on paired roles only; missed and extra roles are in the `roles` row.
