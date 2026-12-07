# State of HN Hiring (2025–2026)

The Hacker News job market in numbers.

**Live at [hn.nerdjfpb.com](https://hn.nerdjfpb.com).** See also the [skill gap](https://hn.nerdjfpb.com/skill-gap) page and [how it was built](https://hn.nerdjfpb.com/how-it-was-built).

Every month Hacker News runs one "Ask HN: Who is hiring?" thread. Each job post is a comment, written as free text. This project reads two years of those threads with a language model, checks the reading against posts labelled by hand, and counts the result with SQL.

![The overview page of the site](docs/readme/overview.png)

| The project in numbers |                                                            |
| ---------------------- | ---------------------------------------------------------- |
| Read into fields       | 7,147 job posts, with 15,572 roles in them                 |
| From                   | 24 monthly threads, January 2025 to December 2026          |
| Checked                | 7 of 8 accuracy targets met on posts the prompt never saw  |
| Cost of the reading    | $58.61, paid once                                          |
| Cost to run            | $0 a month                                                 |

December 2026 is still open: its thread was read up to 7 December.

## Why I built this

AI is clearly reshaping engineering roles, and there are fewer openings than there used to be. After years of building in tech, I wanted to know what is actually worth learning next based on real hiring posts, not social media takes. I built this as an experiment to study the shift myself, learn a few new things in the process, and publish the data so anyone else figuring out their next move can use it too.

## What is on the site

- **Dashboard.** Ten tabs that put 2026 beside 2025: an overview, the market, AI, technology, pay, remote work, levels and industry, year over year, companies, and fun facts. The title of each card is its finding, computed from the data.
- **Skill gap.** Pick the technologies you know. See how many roles that stack matches, and what to learn next.
- **How it was built.** One real job post, followed through every step below.

## How it works

Seven steps. Every step can be run again on its own.

| # | Step    | What happens                                                                                | Code                                            |
| --- | ------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1 | Collect | The Hacker News Search API returns a whole thread in one call.                              | [`scripts/ingest.ts`](scripts/ingest.ts)        |
| 2 | Store   | Postgres (Neon) keeps the raw comments, the model's answers, and the cleaned tables.        | [`db/migrations`](db/migrations)                |
| 3 | Read    | Claude Opus 5.5 reads each comment into one fixed schema: one post, many roles.             | [`src/lib/extraction`](src/lib/extraction)      |
| 4 | Check   | The reading is scored against 50 posts labelled by hand, field by field.                    | [`evals`](evals)                                |
| 5 | Clean   | Rules in code, with no model: company names, technology spellings, places, pay in dollars.  | [`src/lib/normalize`](src/lib/normalize)        |
| 6 | Count   | 47 SQL queries, one file per chart.                                                         | [`db/metrics`](db/metrics)                      |
| 7 | Show    | Next.js builds every page once and serves it as a static file.                              | [`src/app`](src/app)                            |

Four decisions shaped the build:

- **The model reads, SQL counts.** No number on the site comes out of a prompt. The model turns a post into fields once. Every chart is a query over those fields.
- **The check came before the full run.** 50 posts were labelled by hand and the pass bars were set before the first model run. 16 of the posts were kept away from the prompt.
- **The site never asks the database.** The result of each query is saved as a file, with the query beside it: [`src/data/metrics`](src/data/metrics). The pages are built from those files, so a visitor costs nothing.
- **No number is typed into a page.** Titles and figures are computed from the saved results. A test re-scores the unseen posts and fails if the site claims another result.

## Is the reading right?

A model that reads free text can be wrong, so its work is measured.

1. 50 posts were labelled by hand: [`evals/ground-truth.json`](evals/ground-truth.json). The rules for a label are in [`evals/LABELING.md`](evals/LABELING.md).
2. 34 of them were used to tune the prompt. The other 16 were held out: the prompt was never tuned on them.
3. Eight fields have a pass bar. The bars and the scoring rules are in [`evals/SCORING.md`](evals/SCORING.md).
4. Four Claude models read the same posts, and the prompt went through five versions: [`evals/runs`](evals/runs).

The setup that was picked is Claude Opus 5.5 on low effort with prompt v5. Its score on the 16 held-out posts:

| Field                                   | Bar | Score  |
| --------------------------------------- | --- | ------ |
| Is it a job post (`is_job_post`)        | 95% | 100.0% |
| Roles found (`roles`)                   | 90% | 97.0%  |
| Role family (`roles.role_family`)       | 90% | 96.9%  |
| Work mode (`roles.work_modes`)          | 90% | 100.0% |
| Salary (`roles.salary`)                 | 90% | 100.0% |
| Required stack (`roles.stack_required`) | 80% | 89.1%  |
| AI signal (`roles.ai_signal`)           | 90% | 100.0% |
| Company stack (`company_stack`)         | 80% | 0.0%   |

7 of 8 bars are met. The miss is the company's stack: it has one labelled value among the 16 posts, and the model did not match it. 9 of the 16 posts came back with no wrong value at all. The score of every field is in [`evals/runs/v5/holdout.md`](evals/runs/v5/holdout.md).

You can score the run again yourself. It needs no database and no API key:

```bash
pnpm eval:score evals/runs/v5/claude-opus-5-5.low.holdout.json --holdout
```

## What it cost

- **Reading: $58.61**, paid once, for all 7,329 comments: 7,147 job posts and 182 comments that are not job posts. The Message Batches API halves the price. Prompt caching cut the bill by 63%: the rules are the same for every post, so they are paid in full once.
- **Running: $0 a month.** The pages are static files, and the database is on a free plan.

## Run it

You need Node.js 20.9 or newer and pnpm.

```bash
pnpm install
pnpm dev      # the site, on http://localhost:3000
pnpm test     # the tests
pnpm build    # every page, as a file
```

No database and no API key are needed: the pages read the saved results in `src/data/metrics`.

## Rebuild the data

For this you need a Postgres database and access to the Claude API. Put `DATABASE_URL` in `.env.local`. Sign in with `ant auth login`, or put `ANTHROPIC_API_KEY` in `.env.local`.

```bash
pnpm db:migrate         # make the tables
pnpm ingest             # fetch the last 24 threads
pnpm threads:fetch      # the size of every thread since 2011
pnpm backfill send --model opus --effort low --cache 1h         # shows what would be sent and its cost; sends nothing
pnpm backfill send --model opus --effort low --cache 1h --yes   # sends it. This spends API credit
pnpm backfill wait      # saves the answers when the batches end
pnpm fx:fetch           # exchange rates, to turn pay into US dollars
pnpm normalize --write  # fill the cleaned tables
pnpm metrics            # run every query and save its result
```

Each script explains its options at the top of its file.

## Limits of the data

- **One forum.** Every number comes from one monthly thread on Hacker News. Most who post there are startups and software companies, many in the US and Europe. It is not the whole job market.
- **Pay is what a post states.** Only 26% of 2026 roles state pay, and a company chooses whether to. The figure is the middle of the stated range in US dollars, with no equity and no bonus.
- **The newest month is open.** A thread takes posts for about two weeks. An open month is counted as it stands and marked "so far".
- **A model reads free text.** So a field can be wrong. See the check above.

## Where things are

| Folder               | What is in it                                                         |
| -------------------- | --------------------------------------------------------------------- |
| `scripts/`           | The pipeline: one command per step.                                   |
| `db/migrations/`     | The tables.                                                           |
| `db/metrics/`        | The queries: one file per chart.                                      |
| `evals/`             | The hand-labelled posts, the rules, and every model run.              |
| `src/lib/extraction` | The prompt, and the schema the model has to fill.                     |
| `src/lib/normalize`  | The cleaning rules.                                                   |
| `src/lib/eval`       | The scoring.                                                          |
| `src/lib/dashboard`  | Turns saved rows into the findings on a page. Plain functions, tested. |
| `src/data/metrics`   | The saved result of every query.                                      |
| `src/components`     | The pages and the charts.                                             |
| `src/app`            | The routes.                                                           |

## Built with

TypeScript, Next.js 16, React 19, Tailwind CSS 4, Zod, Postgres on Neon, and the Claude API (Message Batches and prompt caching). Claude Code was the pair programmer of the whole build, and Gemini Neon helped with the ideas, the thinking and the rechecking. Every chart is drawn in HTML, CSS, and SVG: there is no chart library.

## Data and credit

The job posts are public comments on Hacker News, written by the people who posted them. This project is not affiliated with Hacker News or Y Combinator.

Built by [Muhammad](https://nerdjfpb.com).

## Licence

The code is under the [MIT licence](LICENSE). The font keeps its own licence, the [SIL Open Font License](src/components/tally/fonts/OFL.txt). The licence covers the code, not the job posts quoted in `evals/`: those stay the words of the people who wrote them.
