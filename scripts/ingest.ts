/**
 * Fetches the most recent "Ask HN: Who is hiring?" threads and upserts their
 * top-level comments (one comment = one job post) into raw_posts.
 *
 *   pnpm ingest                 last 24 threads; cached threads are not re-fetched
 *   pnpm ingest --months=3      only the last 3 threads
 *   pnpm ingest --refresh       re-fetch every thread, ignoring the local cache
 *   pnpm ingest --verify        cross-check each thread against the official HN API
 *
 * Raw thread JSON is saved under data/raw/threads so a thread is fetched once.
 * Threads younger than ACTIVE_DAYS still receive posts, so they are always re-fetched.
 * Safe to re-run: rows are upserted by HN comment ID, edits are detected through
 * the text hash, and comments that have disappeared are flagged, never removed.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createPool } from "./lib/db";

const ALGOLIA = "https://hn.algolia.com/api/v1";
const FIREBASE = "https://hacker-news.firebaseio.com/v0";
const CACHE_DIR = path.join(process.cwd(), "data", "raw", "threads");
const TITLE_PATTERN = /^Ask HN: Who is hiring\? \((\w+) (\d{4})\)$/;
const MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
/** A thread keeps receiving posts for roughly two weeks; re-fetch anything this young. */
const ACTIVE_DAYS = 35;
/** Pause between network fetches of whole threads. */
const FETCH_PAUSE_MS = 1000;
/** If more than this share of a thread's known posts vanish at once, assume a bad fetch. */
const MAX_MISSING_SHARE = 0.2;

type Thread = { id: number; month: string; title: string; createdAt: string };

type AlgoliaItem = {
  id: number;
  type: string;
  author: string | null;
  text: string | null;
  created_at: string;
  children?: AlgoliaItem[];
};

type AlgoliaSearch = {
  hits: { objectID: string; title: string; created_at: string }[];
  nbPages: number;
};

type FirebaseItem = { id: number; kids?: number[]; deleted?: boolean; dead?: boolean } | null;

type RawPost = {
  hn_comment_id: number;
  author: string;
  posted_at: string;
  text_html: string;
  text_hash: string;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson<T>(url: string, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as T;
    } catch (error) {
      if (attempt >= attempts) {
        throw new Error(`GET ${url} failed after ${attempts} attempts: ${(error as Error).message}`);
      }
      await sleep(1000 * 2 ** (attempt - 1));
    }
  }
}

function parseArgs() {
  const args = process.argv.slice(2);
  const known = /^--(months=\d+|refresh|verify)$/;
  const unknown = args.filter((arg) => !known.test(arg));
  if (unknown.length > 0) {
    throw new Error(`Unknown argument(s): ${unknown.join(" ")}. Use --months=N, --refresh, --verify.`);
  }
  const monthsArg = args.find((arg) => arg.startsWith("--months="));
  const months = monthsArg ? Number(monthsArg.split("=")[1]) : 24;
  if (months < 1) throw new Error("--months must be at least 1.");
  return { months, refresh: args.includes("--refresh"), verify: args.includes("--verify") };
}

/** The newest `count` hiring threads, oldest first. Fails if a month is missing. */
async function findThreads(count: number): Promise<Thread[]> {
  const threads: Thread[] = [];
  for (let page = 0; threads.length < count; page++) {
    const result = await fetchJson<AlgoliaSearch>(
      `${ALGOLIA}/search_by_date?tags=story,author_whoishiring&hitsPerPage=100&page=${page}`,
    );
    for (const hit of result.hits) {
      const match = TITLE_PATTERN.exec(hit.title);
      if (!match) continue;
      const monthIndex = MONTH_NAMES.indexOf(match[1].toLowerCase());
      if (monthIndex === -1) continue;
      threads.push({
        id: Number(hit.objectID),
        month: `${match[2]}-${String(monthIndex + 1).padStart(2, "0")}-01`,
        title: hit.title,
        createdAt: hit.created_at,
      });
    }
    if (page + 1 >= result.nbPages) break;
  }
  if (threads.length < count) {
    throw new Error(`Asked for ${count} threads but only ${threads.length} were found.`);
  }

  const newestFirst = threads.sort((a, b) => b.month.localeCompare(a.month)).slice(0, count);
  for (let i = 1; i < newestFirst.length; i++) {
    const expected = new Date(`${newestFirst[i - 1].month}T00:00:00Z`);
    expected.setUTCMonth(expected.getUTCMonth() - 1);
    if (newestFirst[i].month !== expected.toISOString().slice(0, 10)) {
      throw new Error(
        `Thread list has a gap or duplicate: ${newestFirst[i].month} follows ${newestFirst[i - 1].month}.`,
      );
    }
  }
  return newestFirst.reverse();
}

function isActive(thread: Thread): boolean {
  return Date.now() - new Date(thread.createdAt).getTime() < ACTIVE_DAYS * 24 * 60 * 60 * 1000;
}

/** Loads a thread from the local cache, or fetches and caches it. */
async function loadThread(thread: Thread, refresh: boolean): Promise<{ item: AlgoliaItem; source: "cache" | "network" }> {
  const file = path.join(CACHE_DIR, `${thread.id}.json`);
  if (!refresh && !isActive(thread) && existsSync(file)) {
    return { item: JSON.parse(readFileSync(file, "utf8")) as AlgoliaItem, source: "cache" };
  }
  const item = await fetchJson<AlgoliaItem>(`${ALGOLIA}/items/${thread.id}`);
  writeFileSync(file, JSON.stringify(item));
  await sleep(FETCH_PAUSE_MS);
  return { item, source: "network" };
}

/** Top-level comments with a body. Replies, and comments HN has emptied, are left out. */
function topLevelPosts(item: AlgoliaItem): RawPost[] {
  return (item.children ?? [])
    .filter((child) => child.type === "comment" && child.text && child.author)
    .map((child) => ({
      hn_comment_id: child.id,
      author: child.author as string,
      posted_at: child.created_at,
      text_html: child.text as string,
      text_hash: createHash("sha256").update(child.text as string).digest("hex"),
    }));
}

type UpsertResult = { added: number; changed: number; unchanged: number; flaggedDeleted: number; note: string };

async function upsertThread(
  pool: ReturnType<typeof createPool>,
  thread: Thread,
  posts: RawPost[],
): Promise<UpsertResult> {
  if (posts.length === 0) {
    throw new Error(`Thread ${thread.id} (${thread.month}) came back with no posts; refusing to continue.`);
  }
  const client = await pool.connect();
  try {
    await client.query("begin");

    const existing = await client.query<{ hn_comment_id: string; text_hash: string; is_deleted: boolean }>(
      "select hn_comment_id, text_hash, is_deleted from raw_posts where thread_id = $1",
      [thread.id],
    );
    const known = new Map(existing.rows.map((row) => [Number(row.hn_comment_id), row] as const));

    let added = 0;
    let changed = 0;
    for (const post of posts) {
      const before = known.get(post.hn_comment_id);
      if (!before) added++;
      else if (before.text_hash !== post.text_hash) changed++;
    }

    await client.query(
      `insert into raw_posts (hn_comment_id, thread_id, thread_month, author, posted_at, text_html, text_hash)
       select r.hn_comment_id, $1::bigint, $2::date, r.author, r.posted_at, r.text_html, r.text_hash
       from jsonb_to_recordset($3::jsonb)
         as r(hn_comment_id bigint, author text, posted_at timestamptz, text_html text, text_hash text)
       on conflict (hn_comment_id) do update set
         author          = excluded.author,
         text_html       = excluded.text_html,
         text_hash       = excluded.text_hash,
         is_deleted      = false,
         last_seen_at    = now(),
         text_changed_at = case
           when raw_posts.text_hash is distinct from excluded.text_hash then now()
           else raw_posts.text_changed_at
         end`,
      [thread.id, thread.month, JSON.stringify(posts)],
    );

    // Posts we had before that are no longer in the thread: deleted or flagged on HN.
    const fetchedIds = new Set(posts.map((post) => post.hn_comment_id));
    const missing = [...known.entries()]
      .filter(([id, row]) => !fetchedIds.has(id) && !row.is_deleted)
      .map(([id]) => id);

    let flaggedDeleted = 0;
    let note = "";
    if (missing.length > 0) {
      if (missing.length > known.size * MAX_MISSING_SHARE) {
        note = `${missing.length} of ${known.size} known posts missing; looks like a bad fetch, nothing flagged`;
      } else {
        await client.query(
          "update raw_posts set is_deleted = true where hn_comment_id = any($1::bigint[])",
          [missing],
        );
        flaggedDeleted = missing.length;
      }
    }

    await client.query("commit");
    return { added, changed, unchanged: posts.length - added - changed, flaggedDeleted, note };
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Compares the thread's top-level comments with the official HN API.
 * The official list also contains deleted and dead comments, so each ID that
 * Algolia lacks is fetched and classified. Only "live" ones are real gaps.
 */
async function verifyThread(thread: Thread, item: AlgoliaItem) {
  const story = await fetchJson<FirebaseItem>(`${FIREBASE}/item/${thread.id}.json`);
  const algoliaIds = new Set((item.children ?? []).map((child) => child.id));
  const absent = (story?.kids ?? []).filter((id) => !algoliaIds.has(id));

  let deleted = 0;
  let dead = 0;
  const live: number[] = [];
  for (let i = 0; i < absent.length; i += 10) {
    const batch = await Promise.all(
      absent.slice(i, i + 10).map((id) => fetchJson<FirebaseItem>(`${FIREBASE}/item/${id}.json`)),
    );
    batch.forEach((comment, index) => {
      if (!comment || comment.deleted) deleted++;
      else if (comment.dead) dead++;
      else live.push(absent[i + index]);
    });
  }
  return { officialTopLevel: story?.kids?.length ?? 0, deleted, dead, live };
}

async function main() {
  const { months, refresh, verify } = parseArgs();
  mkdirSync(CACHE_DIR, { recursive: true });

  const threads = await findThreads(months);
  console.log(`Found ${threads.length} threads: ${threads[0].month.slice(0, 7)} to ${threads.at(-1)!.month.slice(0, 7)}\n`);

  const pool = createPool();
  const totals = { posts: 0, added: 0, changed: 0, flaggedDeleted: 0, liveGaps: 0 };
  const header = verify
    ? "month    thread     source   posts  added  changed  gone  | official  deleted  dead  live-gaps"
    : "month    thread     source   posts  added  changed  gone";
  console.log(header);

  try {
    for (const thread of threads) {
      const { item, source } = await loadThread(thread, refresh);
      const posts = topLevelPosts(item);
      const result = await upsertThread(pool, thread, posts);

      let line =
        `${thread.month.slice(0, 7)}  ${String(thread.id).padEnd(9)}  ${source.padEnd(7)}  ` +
        `${String(posts.length).padStart(5)}  ${String(result.added).padStart(5)}  ` +
        `${String(result.changed).padStart(7)}  ${String(result.flaggedDeleted).padStart(4)}`;

      if (verify) {
        const check = await verifyThread(thread, item);
        totals.liveGaps += check.live.length;
        line +=
          `  | ${String(check.officialTopLevel).padStart(8)}  ${String(check.deleted).padStart(7)}  ` +
          `${String(check.dead).padStart(4)}  ${String(check.live.length).padStart(9)}`;
        if (check.live.length > 0) line += `  ${check.live.join(",")}`;
      }
      if (result.note) line += `  ! ${result.note}`;
      console.log(line);

      totals.posts += posts.length;
      totals.added += result.added;
      totals.changed += result.changed;
      totals.flaggedDeleted += result.flaggedDeleted;
    }

    const count = await pool.query<{ total: string; live: string }>(
      "select count(*) as total, count(*) filter (where not is_deleted) as live from raw_posts",
    );
    console.log(
      `\nFetched ${totals.posts} posts: ${totals.added} added, ${totals.changed} changed, ` +
        `${totals.flaggedDeleted} flagged as gone.`,
    );
    console.log(`raw_posts now holds ${count.rows[0].total} rows (${count.rows[0].live} not flagged as gone).`);
    if (verify) {
      console.log(
        totals.liveGaps === 0
          ? "Verify: no live post is missing compared with the official HN API."
          : `Verify: ${totals.liveGaps} live post(s) exist on HN but not in the Algolia data (IDs listed above).`,
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
