/**
 * Sends posts to the extraction model through the Message Batches API (half
 * price, answers within a day) and saves the raw answers in the extractions table.
 *
 *   pnpm backfill send --model opus --effort low --limit 200 --cache 1h
 *                                    what would be sent and what it may cost; sends nothing
 *   pnpm backfill send --model opus --effort low --limit 200 --cache 1h --yes
 *                                    sends it. This spends API credit.
 *   pnpm backfill status             every batch and how far it is
 *   pnpm backfill wait               checks every 30 seconds until every batch has ended, then collects and reports
 *   pnpm backfill collect            saves the results of ended batches
 *   pnpm backfill report             answers, cache hits and cost of the latest batch (--batch <id> for another)
 *
 * A post is sent once per setup (model, effort, prompt version, schema version):
 * `send` skips posts that already have a row, so a pilot of 200 posts is not paid
 * for again by the full run. Posts are taken in a fixed shuffled order, so a pilot
 * is a fair sample of all months. `--retry-failed` sends again only the posts whose
 * answer failed or was rejected by the schema, and nothing else. `--changed` sends
 * again only the posts whose text was edited on Hacker News after their answer was
 * made: a refresh of a month that is still open uses it. `--posts 123,456` narrows
 * any of the three choices to the posts named, for example to try a few posts on another effort.
 *
 * With --cache, the first post is sent live as a warm-up: it writes the shared
 * prompt to the cache, and the batch requests can then read it at a fraction of
 * the input price. Whether they do is best-effort inside a batch: `report` shows it.
 *
 * Needs DATABASE_URL and an API sign-in: `ant auth login`, or ANTHROPIC_API_KEY in .env.local.
 */
import type Anthropic from "@anthropic-ai/sdk";
import type { Pool } from "@neondatabase/serverless";
import { existsSync } from "node:fs";
import path from "node:path";
import { EXTRACTION_PROMPT_VERSION } from "../src/lib/extraction/prompt";
import { EXTRACTION_SCHEMA_VERSION } from "../src/lib/extraction/schema";
import { htmlToText } from "../src/lib/hn-text";
import { createAnthropicClient, resolveModel } from "./lib/anthropic";
import { chunk, customIdFor, estimateCostUsd, parsePostIds, postIdFrom, readBatchResult, readMessage, type ExtractionResult } from "./lib/backfill";
import { createPool } from "./lib/db";
import { loadEvalRun } from "./lib/eval-run";
import { buildExtractionRequest, CACHE_DURATIONS, EFFORT_LEVELS, type CacheDuration, type Effort } from "./lib/extract";
import { BATCH_DISCOUNT, PRICES, requestCostUsd } from "./lib/prices";

const COMMANDS = ["send", "status", "wait", "collect", "report"] as const;
const VALUE_OPTIONS = new Set(["--model", "--effort", "--limit", "--cache", "--batch-size", "--batch", "--max-minutes", "--posts"]);
const FLAG_OPTIONS = new Set(["--yes", "--retry-failed", "--changed", "--force"]);

/** Requests per batch. One request is about 18 KB, so 4,000 stay far below the API's 256 MB and 100,000 limits. */
const DEFAULT_BATCH_SIZE = 4000;
const POLL_SECONDS = 30;
const DEFAULT_MAX_MINUTES = 120;
const SAVE_EVERY = 200;

/** What a row in extractions belongs to. A change to any of the four is a new setup. */
interface Setup {
  model: string;
  effort: string;
  promptVersion: string;
  schemaVersion: string;
}

interface PendingPost {
  hn_comment_id: string;
  text_html: string;
  text_hash: string;
}

interface BatchRow {
  batch_id: string;
  model: string;
  effort: string;
  prompt_version: string;
  schema_version: string;
  cache: string | null;
  request_count: number;
  status: string;
  created_at: Date;
  ended_at: Date | null;
  collected_at: Date | null;
}

const usd = (value: number) => `$${value.toFixed(value < 1 ? 3 : 2)}`;
const whole = (value: number) => Math.round(value).toLocaleString("en-US");
const setupParams = (setup: Setup) => [setup.model, setup.effort, setup.promptVersion, setup.schemaVersion];
const describeSetup = (setup: Setup, cache: string | null | undefined) =>
  `${setup.model}, effort ${setup.effort}, prompt ${setup.promptVersion}, schema ${setup.schemaVersion}${cache ? `, cache ${cache}` : ", no caching"}`;

function parseArgs(argv: string[]) {
  const [command, ...rest] = argv;
  if (!COMMANDS.includes(command as (typeof COMMANDS)[number])) {
    throw new Error(`Pass a command: ${COMMANDS.join(", ")}. See the top of scripts/backfill.ts.`);
  }
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let index = 0; index < rest.length; index++) {
    const arg = rest[index];
    if (VALUE_OPTIONS.has(arg)) {
      const value = rest[++index];
      if (value === undefined || value.startsWith("--")) throw new Error(`${arg} needs a value.`);
      values.set(arg, value);
    } else if (FLAG_OPTIONS.has(arg)) {
      flags.add(arg);
    } else {
      throw new Error(`Unknown option ${arg}. See the top of scripts/backfill.ts for the options.`);
    }
  }
  return { command: command as (typeof COMMANDS)[number], values, flags };
}

function positiveInt(text: string | undefined, option: string): number | undefined {
  if (text === undefined) return undefined;
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${option} must be a whole number above 0.`);
  return value;
}

const SAME_SETUP = "e.hn_comment_id = r.hn_comment_id and e.model = $1 and e.effort = $2 and e.prompt_version = $3 and e.schema_version = $4";
/** Posts never sent for this setup. */
const NOT_SENT = `not r.is_deleted and not exists (select 1 from extractions e where ${SAME_SETUP})`;
/** Posts that were sent for this setup, but whose answer failed or was rejected by the schema. */
const NEEDS_RETRY = `not r.is_deleted and exists (select 1 from extractions e where ${SAME_SETUP} and e.status in ('failed', 'invalid'))`;

/** Posts that have an answer for this setup, made from a text that has been edited on Hacker News since. */
const CHANGED = `not r.is_deleted and exists (select 1 from extractions e where ${SAME_SETUP} and e.extracted_text_hash <> r.text_hash)`;

/** Narrows the choice to the posts named with --posts. `position` is the number of the query parameter that holds them. */
const onlyNamed = (only: number[] | undefined, position: number) => (only ? `and r.hn_comment_id = any($${position}::bigint[])` : "");

/** `choice` is one of the three conditions above: NOT_SENT, NEEDS_RETRY or CHANGED. */
async function countPending(pool: Pool, setup: Setup, choice: string, only?: number[]): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `select count(*)::int as count from raw_posts r where ${choice} ${onlyNamed(only, 5)}`,
    only ? [...setupParams(setup), only] : setupParams(setup),
  );
  return rows[0].count;
}

async function pendingPosts(pool: Pool, setup: Setup, choice: string, limit: number, only?: number[]): Promise<PendingPost[]> {
  // md5 of the ID gives a shuffled order that is the same on every run.
  const { rows } = await pool.query<PendingPost>(
    `select r.hn_comment_id, r.text_html, r.text_hash from raw_posts r where ${choice} ${onlyNamed(only, 6)}
     order by md5(r.hn_comment_id::text) limit $5`,
    only ? [...setupParams(setup), limit, only] : [...setupParams(setup), limit],
  );
  return rows;
}

/** Marks posts as sent. Takes a pool or a transaction client. */
async function recordSent(db: Pick<Pool, "query">, setup: Setup, posts: PendingPost[], batchId: string | null): Promise<void> {
  await db.query(
    `insert into extractions (hn_comment_id, model, effort, prompt_version, schema_version, extracted_text_hash, batch_id, status)
     select post.id, $1, $2, $3, $4, post.hash, $5, 'sent'
     from unnest($6::bigint[], $7::text[]) as post(id, hash)
     on conflict (hn_comment_id, model, effort, prompt_version, schema_version) do update set
       extracted_text_hash = excluded.extracted_text_hash, batch_id = excluded.batch_id, status = 'sent',
       output = null, error = null, stop_reason = null,
       input_tokens = 0, output_tokens = 0, thinking_tokens = 0,
       cache_read_tokens = 0, cache_write_5m_tokens = 0, cache_write_1h_tokens = 0,
       cost_usd = null, sent_at = now(), finished_at = null`,
    [...setupParams(setup), batchId, posts.map((post) => post.hn_comment_id), posts.map((post) => post.text_hash)],
  );
}

async function recordResults(pool: Pool, setup: Setup, results: { id: number; result: ExtractionResult }[], batch: boolean): Promise<void> {
  if (results.length === 0) return;
  const column = <T>(pick: (result: ExtractionResult) => T) => results.map((item) => pick(item.result));
  await pool.query(
    `update extractions e set
       status = v.status, output = v.output::jsonb, error = v.error, stop_reason = v.stop_reason,
       input_tokens = v.input_tokens, output_tokens = v.output_tokens, thinking_tokens = v.thinking_tokens,
       cache_read_tokens = v.cache_read, cache_write_5m_tokens = v.write_5m, cache_write_1h_tokens = v.write_1h,
       cost_usd = v.cost, finished_at = now()
     from unnest($5::bigint[], $6::text[], $7::text[], $8::text[], $9::text[],
                 $10::int[], $11::int[], $12::int[], $13::int[], $14::int[], $15::int[], $16::numeric[])
       as v(id, status, output, error, stop_reason, input_tokens, output_tokens, thinking_tokens, cache_read, write_5m, write_1h, cost)
     where e.hn_comment_id = v.id and e.model = $1 and e.effort = $2 and e.prompt_version = $3 and e.schema_version = $4`,
    [
      ...setupParams(setup),
      results.map((item) => item.id),
      column((result) => result.status),
      column((result) => (result.output === null || result.output === undefined ? null : JSON.stringify(result.output))),
      column((result) => result.error),
      column((result) => result.stopReason),
      column((result) => result.tokens.input),
      column((result) => result.tokens.output),
      column((result) => result.tokens.thinking),
      column((result) => result.tokens.cacheRead),
      column((result) => result.tokens.cacheWrite5m),
      column((result) => result.tokens.cacheWrite1h),
      column((result) => requestCostUsd(setup.model, result.tokens, { batch })),
    ],
  );
}

/** Average tokens a post in the eval run of this setup, or null when there is no such run. */
function measuredSizes(setup: Setup): { file: string; input: number; output: number } | null {
  const file = path.join("evals", "runs", setup.promptVersion, `${setup.model}.${setup.effort}.json`);
  if (!existsSync(file)) return null;
  const usages = loadEvalRun(file).predictions.flatMap((prediction) => prediction.usage ?? []);
  if (usages.length === 0) return null;
  const average = (pick: (usage: (typeof usages)[number]) => number) => usages.reduce((sum, usage) => sum + pick(usage), 0) / usages.length;
  return {
    file,
    input: average((usage) => usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens),
    output: average((usage) => usage.output_tokens),
  };
}

async function send(pool: Pool, values: Map<string, string>, flags: Set<string>): Promise<void> {
  const modelName = values.get("--model");
  if (!modelName) throw new Error("Pass --model: haiku, sonnet, opus, or an exact model ID.");
  const effort = values.get("--effort") as Effort | undefined;
  if (!effort || !EFFORT_LEVELS.includes(effort)) throw new Error(`Pass --effort: one of ${EFFORT_LEVELS.join(", ")}.`);
  const cache = values.get("--cache") as CacheDuration | undefined;
  if (cache !== undefined && !CACHE_DURATIONS.includes(cache)) throw new Error(`--cache must be one of ${CACHE_DURATIONS.join(", ")}.`);
  const limit = positiveInt(values.get("--limit"), "--limit");
  const batchSize = positiveInt(values.get("--batch-size"), "--batch-size") ?? DEFAULT_BATCH_SIZE;
  const retry = flags.has("--retry-failed");
  const changed = flags.has("--changed");
  if (retry && changed) throw new Error("Pass --retry-failed or --changed, not both.");
  const choice = changed ? CHANGED : retry ? NEEDS_RETRY : NOT_SENT;
  const named = values.get("--posts");
  const only = named === undefined ? undefined : parsePostIds(named);
  const model = resolveModel(modelName);
  const setup: Setup = { model, effort, promptVersion: EXTRACTION_PROMPT_VERSION, schemaVersion: EXTRACTION_SCHEMA_VERSION };

  const sizes = measuredSizes(setup);
  if (!sizes && !flags.has("--force")) {
    throw new Error(
      `There is no eval run for this setup (evals/runs/${setup.promptVersion}/${model}.${effort}.json). ` +
        `Run pnpm eval:run --model ${modelName} --effort ${effort} first, so the backfill never uses a setup that was not measured. --force skips this check.`,
    );
  }

  const remaining = await countPending(pool, setup, choice, only);
  const posts = await pendingPosts(pool, setup, choice, limit ?? remaining, only);
  console.log(`Setup: ${describeSetup(setup, cache)}.`);
  console.log(
    `Posts: ${whole(posts.length)} to send now; ` +
      (changed ? `${whole(remaining)} were edited on Hacker News after their answer for this setup.` : retry ? `${whole(remaining)} have a failed or rejected answer for this setup.` : `${whole(remaining)} have no extraction for this setup yet.`) +
      (only ? ` Only the ${whole(only.length)} posts named with --posts were looked at.` : ""),
  );
  if (posts.length === 0) return;

  if (sizes) {
    const estimate = (hitRate?: number) =>
      estimateCostUsd({ model, posts: posts.length, inputTokens: sizes.input, outputTokens: sizes.output, batch: true, cache: hitRate === undefined ? undefined : cache, cacheHitRate: hitRate });
    const show = (value: number | null) => (value === null ? "no price on file" : usd(value));
    console.log(`Sizes from ${sizes.file}: ${whole(sizes.input)} input and ${whole(sizes.output)} output tokens a post.`);
    console.log("Estimated cost as a batch:");
    console.log(`  without caching                 ${show(estimate())}`);
    if (cache) {
      console.log(`  with caching, every request hits ${show(estimate(1))}`);
      console.log(`  with caching, half of them hit   ${show(estimate(0.5))}`);
      console.log(`  with caching, none hits          ${show(estimate(0))}`);
    }
  }
  if (!flags.has("--yes")) {
    console.log("\nNothing was sent. Add --yes to send.");
    return;
  }

  const api = createAnthropicClient();
  const requestFor = (post: PendingPost) => buildExtractionRequest({ model, effort, postText: htmlToText(post.text_html), cache });
  let toBatch = posts;

  if (cache) {
    // A cache entry can be read only after the request that writes it has started to answer.
    // Sending one post live first means the batch finds the entry already there.
    const [first, ...rest] = posts;
    toBatch = rest;
    const id = Number(first.hn_comment_id);
    console.log(`\nWarm-up: post ${id} is sent live, to put the shared prompt in the cache.`);
    await recordSent(pool, setup, [first], null);
    let result: ExtractionResult;
    try {
      result = readMessage(await api.messages.create(requestFor(first)));
    } catch (error) {
      const tokens = { input: 0, output: 0, thinking: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 };
      await recordResults(pool, setup, [{ id, result: { status: "failed", output: null, error: (error as Error).message, stopReason: null, tokens } }], false);
      throw new Error(`The warm-up request failed, so no batch was sent: ${(error as Error).message}`);
    }
    await recordResults(pool, setup, [{ id, result }], false);
    const written = result.tokens.cacheWrite5m + result.tokens.cacheWrite1h;
    console.log(
      `  answer ${result.status}; cache written ${whole(written)} tokens, read ${whole(result.tokens.cacheRead)}; ` +
        `cost ${usd(requestCostUsd(model, result.tokens) ?? 0)} (live, full price)`,
    );
    if (written + result.tokens.cacheRead === 0 && !flags.has("--force")) {
      throw new Error("The shared prompt was not cached, so caching would only add cost. No batch was sent. Run again without --cache.");
    }
  }

  for (const group of chunk(toBatch, batchSize)) {
    const batch = await api.messages.batches.create({
      requests: group.map((post) => ({ custom_id: customIdFor(Number(post.hn_comment_id)), params: requestFor(post) })),
    });
    try {
      const transaction = await pool.connect();
      try {
        await transaction.query("begin");
        await transaction.query(
          `insert into extraction_batches (batch_id, model, effort, prompt_version, schema_version, cache, request_count, status, created_at)
           values ($5, $1, $2, $3, $4, $6, $7, $8, $9)`,
          [...setupParams(setup), batch.id, cache ?? null, group.length, batch.processing_status, batch.created_at],
        );
        await recordSent(transaction, setup, group, batch.id);
        await transaction.query("commit");
      } catch (error) {
        await transaction.query("rollback");
        throw error;
      } finally {
        transaction.release();
      }
    } catch (error) {
      // A batch nobody can find again would be paid for and lost.
      await api.messages.batches.cancel(batch.id).catch(() => undefined);
      throw new Error(`Batch ${batch.id} was created but could not be recorded, so it was cancelled: ${(error as Error).message}`);
    }
    console.log(`Sent batch ${batch.id}: ${whole(group.length)} posts.`);
  }
  console.log("\nNext: pnpm backfill wait");
}

/** Asks the API how far each unfinished batch is, and stores the answer. Returns the batches still running. */
async function refreshStatuses(pool: Pool, api: Anthropic, print: boolean): Promise<number> {
  const { rows } = await pool.query<BatchRow>("select * from extraction_batches where status <> 'ended' order by created_at");
  let running = 0;
  for (const row of rows) {
    const batch = await api.messages.batches.retrieve(row.batch_id);
    await pool.query("update extraction_batches set status = $2, ended_at = $3 where batch_id = $1", [batch.id, batch.processing_status, batch.ended_at]);
    if (batch.processing_status !== "ended") running++;
    if (print) {
      const counts = batch.request_counts;
      console.log(
        `  ${batch.id}  ${batch.processing_status}  processing ${counts.processing}, succeeded ${counts.succeeded}, ` +
          `errored ${counts.errored}, expired ${counts.expired}, canceled ${counts.canceled}`,
      );
    }
  }
  return running;
}

async function status(pool: Pool, api: Anthropic): Promise<void> {
  console.log("Batches that had not ended at the last check:");
  const running = await refreshStatuses(pool, api, true);
  if (running === 0) console.log("  none running");

  const { rows } = await pool.query<BatchRow>("select * from extraction_batches order by created_at");
  console.log(`\nAll batches (${rows.length}):`);
  for (const row of rows) {
    console.log(
      `  ${row.batch_id}  ${row.status.padEnd(11)}  ${String(row.request_count).padStart(5)} posts  ` +
        `${describeSetup({ model: row.model, effort: row.effort, promptVersion: row.prompt_version, schemaVersion: row.schema_version }, row.cache)}  ` +
        `${row.collected_at ? "collected" : row.status === "ended" ? "NOT collected: pnpm backfill collect" : ""}`,
    );
  }

  // A batch the database does not know was paid for but would never be collected.
  const known = new Set(rows.map((row) => row.batch_id));
  const recent = await api.messages.batches.list({ limit: 20 });
  const unknown = recent.data.filter((batch) => !known.has(batch.id) && batch.processing_status !== "ended");
  if (unknown.length > 0) {
    console.log(`\nWarning: ${unknown.length} running batch(es) in this API account are not in the database: ${unknown.map((batch) => batch.id).join(", ")}`);
  }
}

async function collect(pool: Pool, api: Anthropic): Promise<void> {
  await refreshStatuses(pool, api, false);
  const { rows } = await pool.query<BatchRow>("select * from extraction_batches where status = 'ended' and collected_at is null order by created_at");
  if (rows.length === 0) {
    console.log("Nothing to collect: no ended batch is waiting.");
    return;
  }
  for (const row of rows) {
    const setup: Setup = { model: row.model, effort: row.effort, promptVersion: row.prompt_version, schemaVersion: row.schema_version };
    if (setup.schemaVersion !== EXTRACTION_SCHEMA_VERSION) {
      console.log(`Warning: batch ${row.batch_id} was sent with schema ${setup.schemaVersion}; its answers are checked against ${EXTRACTION_SCHEMA_VERSION}.`);
    }
    let saved = 0;
    const waiting: { id: number; result: ExtractionResult }[] = [];
    for await (const item of await api.messages.batches.results(row.batch_id)) {
      const id = postIdFrom(item.custom_id);
      if (id === null) continue;
      waiting.push({ id, result: readBatchResult(item.result) });
      if (waiting.length >= SAVE_EVERY) {
        saved += waiting.length;
        await recordResults(pool, setup, waiting.splice(0), true);
      }
    }
    saved += waiting.length;
    await recordResults(pool, setup, waiting, true);
    const missing = await pool.query(
      "update extractions set status = 'failed', error = 'no result in the batch', finished_at = now() where batch_id = $1 and status = 'sent'",
      [row.batch_id],
    );
    await pool.query("update extraction_batches set collected_at = now() where batch_id = $1", [row.batch_id]);
    console.log(`Collected batch ${row.batch_id}: ${whole(saved)} results saved${missing.rowCount ? `, ${missing.rowCount} had no result` : ""}.`);
  }
}

async function report(pool: Pool, batchId: string | undefined): Promise<void> {
  const found = batchId
    ? await pool.query<BatchRow>("select * from extraction_batches where batch_id = $1", [batchId])
    : await pool.query<BatchRow>("select * from extraction_batches order by created_at desc limit 1");
  const batch = found.rows[0];
  if (!batch) throw new Error(batchId ? `No batch ${batchId} in the database.` : "No batch has been sent yet.");
  const setup: Setup = { model: batch.model, effort: batch.effort, promptVersion: batch.prompt_version, schemaVersion: batch.schema_version };

  const { rows } = await pool.query<Record<string, number>>(
    `select count(*)::int as requests,
            count(*) filter (where status = 'ok')::int as ok,
            count(*) filter (where status = 'invalid')::int as invalid,
            count(*) filter (where status = 'failed')::int as failed,
            count(*) filter (where status = 'sent')::int as waiting,
            count(*) filter (where cache_read_tokens > 0)::int as cache_hits,
            count(*) filter (where cache_write_5m_tokens + cache_write_1h_tokens > 0)::int as cache_writes,
            coalesce(sum(input_tokens), 0)::float8 as input,
            coalesce(sum(output_tokens), 0)::float8 as output,
            coalesce(sum(thinking_tokens), 0)::float8 as thinking,
            coalesce(sum(cache_read_tokens), 0)::float8 as cache_read,
            coalesce(sum(cache_write_5m_tokens + cache_write_1h_tokens), 0)::float8 as cache_written,
            coalesce(sum(cost_usd), 0)::float8 as cost
     from extractions where batch_id = $1`,
    [batch.batch_id],
  );
  const total = rows[0];
  const answered = total.requests - total.waiting - total.failed;

  console.log(`Batch ${batch.batch_id}: ${describeSetup(setup, batch.cache)}`);
  const minutes = batch.ended_at ? Math.round((batch.ended_at.getTime() - batch.created_at.getTime()) / 60000) : null;
  console.log(`Sent ${batch.created_at.toISOString().slice(0, 16).replace("T", " ")} UTC; ${minutes === null ? `status ${batch.status}` : `ended after ${minutes} min`}.`);
  if (total.waiting > 0) console.log(`${total.waiting} request(s) have no result saved yet: run pnpm backfill collect once the batch has ended.`);
  if (answered === 0) return;

  const each = (value: number) => whole(value / answered);
  const price = PRICES[setup.model];
  console.log(`\nAnswers        ${total.requests} sent: ${total.ok} valid, ${total.invalid} rejected by the schema, ${total.failed} failed`);
  if (batch.cache) {
    console.log(
      `Cache          read by ${total.cache_hits} of ${answered} requests (${((total.cache_hits / answered) * 100).toFixed(0)}%); written by ${total.cache_writes}`,
    );
  }
  console.log(
    `Tokens a post  input ${each(total.input)}, cache read ${each(total.cache_read)}, cache written ${each(total.cache_written)}, ` +
      `output ${each(total.output)} (thinking ${each(total.thinking)})`,
  );
  if (!price) {
    console.log("Cost           no price on file for this model");
  } else {
    const perPost = total.cost / answered;
    // The same tokens with nothing cached: every input token at the plain input price.
    const plain = (((total.input + total.cache_read + total.cache_written) * price.input + total.output * price.output) / 1e6) * BATCH_DISCOUNT;
    console.log(`Cost           ${usd(total.cost)} for ${answered} posts: $${perPost.toFixed(4)} a post`);
    if (batch.cache) console.log(`Not cached     the same tokens would have cost ${usd(plain)}: $${(plain / answered).toFixed(4)} a post`);

    const posts = await pool.query<{ count: number }>("select count(*)::int as count from raw_posts where not is_deleted");
    const remaining = await countPending(pool, setup, NOT_SENT);
    console.log(`\nAt this batch's cost a post: all ${whole(posts.rows[0].count)} posts ${usd(perPost * posts.rows[0].count)}; the ${whole(remaining)} still to do ${usd(perPost * remaining)}.`);
  }

  const problems = await pool.query<{ hn_comment_id: string; status: string; error: string | null }>(
    "select hn_comment_id, status, error from extractions where batch_id = $1 and status in ('invalid', 'failed') order by hn_comment_id limit 15",
    [batch.batch_id],
  );
  if (problems.rows.length > 0) {
    console.log(`\nNot usable (first ${problems.rows.length}):`);
    for (const row of problems.rows) console.log(`  ${row.hn_comment_id}  ${row.status}  ${(row.error ?? "").slice(0, 200)}`);
  }
}

async function wait(pool: Pool, api: Anthropic, maxMinutes: number): Promise<void> {
  const deadline = Date.now() + maxMinutes * 60_000;
  for (;;) {
    console.log(new Date().toISOString().slice(11, 19));
    const running = await refreshStatuses(pool, api, true);
    if (running === 0) break;
    if (Date.now() > deadline) {
      console.log(`Still running after ${maxMinutes} minutes. Run pnpm backfill wait again; nothing is lost.`);
      process.exitCode = 2;
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_SECONDS * 1000));
  }
  await collect(pool, api);
  console.log("");
  await report(pool, undefined);
}

async function main() {
  const { command, values, flags } = parseArgs(process.argv.slice(2));
  const pool = createPool();
  try {
    if (command === "send") await send(pool, values, flags);
    else if (command === "report") await report(pool, values.get("--batch"));
    else {
      const api = createAnthropicClient();
      if (command === "status") await status(pool, api);
      else if (command === "collect") await collect(pool, api);
      else await wait(pool, api, positiveInt(values.get("--max-minutes"), "--max-minutes") ?? DEFAULT_MAX_MINUTES);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
