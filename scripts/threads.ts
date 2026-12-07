/**
 * Saves the size of every "Ask HN: Who is hiring?" thread since 2011 in the
 * threads table: one row per thread, with its number of top-level comments.
 *
 *   pnpm threads:fetch
 *
 * It uses the public HN API and no model, so it costs nothing. The charts that
 * need many years (how big the threads were, which calendar months are slow)
 * read this table; everything else reads the two years of extracted posts.
 *
 * Safe to run again: rows are upserted by thread ID. Needs DATABASE_URL.
 */
import { chunk } from "./lib/backfill";
import { createPool } from "./lib/db";

const FIREBASE = "https://hacker-news.firebaseio.com/v0";
const ACCOUNT = "whoishiring";
const TITLE_PATTERN = /^Ask HN: Who is hiring\? \((\w+) (\d{4})\)$/i;
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const FETCHES_AT_ONCE = 25;

type FirebaseUser = { submitted?: number[] } | null;
type FirebaseItem = { id: number; type?: string; title?: string; time?: number; kids?: number[]; deleted?: boolean; dead?: boolean } | null;

export interface ThreadSize {
  thread_id: number;
  thread_month: string; // first day of the month, YYYY-MM-DD
  title: string;
  opened_at: string;
  top_level_comments: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson<T>(url: string, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as T;
    } catch (error) {
      if (attempt >= attempts) throw new Error(`GET ${url} failed after ${attempts} attempts: ${(error as Error).message}`);
      await sleep(500 * 2 ** (attempt - 1));
    }
  }
}

/** The month a thread is for, from its title: "Ask HN: Who is hiring? (May 2019)" gives 2019-05-01. Null for any other title. */
export function threadMonth(title: string): string | null {
  const match = TITLE_PATTERN.exec(title.trim());
  if (!match) return null;
  const monthIndex = MONTH_NAMES.indexOf(match[1].toLowerCase());
  if (monthIndex === -1) return null;
  return `${match[2]}-${String(monthIndex + 1).padStart(2, "0")}-01`;
}

async function main() {
  const user = await fetchJson<FirebaseUser>(`${FIREBASE}/user/${ACCOUNT}.json`);
  const ids = user?.submitted ?? [];
  if (ids.length === 0) throw new Error(`The HN API returned no submissions for ${ACCOUNT}.`);

  const threads: ThreadSize[] = [];
  for (const group of chunk(ids, FETCHES_AT_ONCE)) {
    const items = await Promise.all(group.map((id) => fetchJson<FirebaseItem>(`${FIREBASE}/item/${id}.json`)));
    for (const item of items) {
      if (!item || item.type !== "story" || item.deleted || item.dead || !item.title || !item.time) continue;
      const month = threadMonth(item.title);
      if (month === null) continue; // "Who wants to be hired?", "Freelancer?" and other posts of the account
      threads.push({
        thread_id: item.id,
        thread_month: month,
        title: item.title,
        opened_at: new Date(item.time * 1000).toISOString(),
        top_level_comments: item.kids?.length ?? 0,
      });
    }
  }

  // A month posted twice (it happened in the early years): keep the larger thread, which is the one people used.
  const byMonth = new Map<string, ThreadSize>();
  for (const thread of threads) {
    const kept = byMonth.get(thread.thread_month);
    if (!kept || thread.top_level_comments > kept.top_level_comments) byMonth.set(thread.thread_month, thread);
  }
  const rows = [...byMonth.values()].sort((a, b) => a.thread_month.localeCompare(b.thread_month));
  if (rows.length < 24) throw new Error(`Only ${rows.length} threads were found; expected more than a hundred. Nothing was written.`);

  const pool = createPool();
  try {
    await pool.query(
      `insert into threads (thread_id, thread_month, title, opened_at, top_level_comments, fetched_at)
       select thread_id, thread_month, title, opened_at, top_level_comments, now()
         from jsonb_to_recordset($1::jsonb) as t(thread_id bigint, thread_month date, title text, opened_at timestamptz, top_level_comments integer)
       on conflict (thread_month) do update set
         thread_id = excluded.thread_id, title = excluded.title, opened_at = excluded.opened_at,
         top_level_comments = excluded.top_level_comments, fetched_at = excluded.fetched_at`,
      [JSON.stringify(rows)],
    );
  } finally {
    await pool.end();
  }

  const years = new Map<string, { threads: number; comments: number }>();
  for (const row of rows) {
    const year = years.get(row.thread_month.slice(0, 4)) ?? { threads: 0, comments: 0 };
    year.threads++;
    year.comments += row.top_level_comments;
    years.set(row.thread_month.slice(0, 4), year);
  }
  console.log("year  threads  comments a month (average)");
  for (const [year, total] of years) console.log(`${year}  ${String(total.threads).padStart(7)}  ${String(Math.round(total.comments / total.threads)).padStart(8)}`);
  console.log(`\nSaved ${rows.length} threads, ${rows[0].thread_month.slice(0, 7)} to ${rows.at(-1)!.thread_month.slice(0, 7)}.`);
  if (threads.length !== rows.length) console.log(`${threads.length - rows.length} month(s) had two threads; the larger one was kept.`);
}

// Runs only when started as a script, so the tests can import threadMonth without a network call.
if (process.argv[1]?.endsWith("threads.ts")) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
