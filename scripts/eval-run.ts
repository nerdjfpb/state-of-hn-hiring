/**
 * Runs the extraction prompt over the eval posts with one or more models, and
 * saves each model's answers as a run file under evals/runs/<prompt version>/.
 *
 *   pnpm eval:run --model all --dry-run     what would be sent and a rough cost; no API call
 *   pnpm eval:run --model haiku --limit 3   the first 3 posts only: a cheap check that it all works
 *   pnpm eval:run --model haiku             one model, the tuning posts
 *   pnpm eval:run --model all               haiku, sonnet, opus and fable, cheapest first
 *   pnpm eval:run --model sonnet --effort medium
 *   pnpm eval:run --model haiku --resume    run again only the posts that failed
 *   pnpm eval:run --model haiku --effort max --resume --max-tokens 64000
 *                                           the same, with more room: for answers cut off while the model was still thinking
 *   pnpm eval:run --model haiku --tag run2  a second run of the same setup, kept beside the first
 *   pnpm eval:run --model opus --cache 5m --concurrency 1 --limit 6 --tag cache-test
 *                                           with the shared prompt cached: shows how many input tokens are re-read cheaply
 *   pnpm eval:run --model haiku --holdout --final   the held-out posts: once, when the prompt is finished
 *   pnpm eval:run --model opus --field-check ai-tools
 *                                           the extra posts of evals/field-checks/ai-tools.json; score with pnpm eval:field
 *
 * Every model gets the same prompt, the same posts and the same effort setting,
 * so a difference in score comes from the model. This spends API credit.
 *
 * Needs DATABASE_URL (the post texts) and an API sign-in: `ant auth login`, or
 * ANTHROPIC_API_KEY in .env.local. Score the result with `pnpm eval:compare`.
 */
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EXTRACTION_PROMPT_VERSION, EXTRACTION_SYSTEM_PROMPT } from "../src/lib/extraction/prompt";
import { EXTRACTION_SCHEMA_VERSION, postExtractionSchema } from "../src/lib/extraction/schema";
import { createAnthropicClient, MODEL_ALIASES, resolveModel } from "./lib/anthropic";
import { loadEvalRun, type EvalPrediction, type EvalRun, type EvalUsage } from "./lib/eval-run";
import {
  buildExtractionRequest,
  CACHE_DURATIONS,
  DEFAULT_MAX_TOKENS,
  EFFORT_LEVELS,
  EXTRACTION_OUTPUT_SCHEMA,
  readExtractionResponse,
  readUsage,
  type CacheDuration,
  type Effort,
} from "./lib/extract";
import { loadFieldCheck } from "./lib/field-check";
import { loadGroundTruth } from "./lib/ground-truth";
import { loadPostTexts } from "./lib/posts";
import { PRICES, usageCostUsd } from "./lib/prices";

const DEFAULT_EFFORT: Effort = "low";
const DEFAULT_CONCURRENCY = 3;
/** For --dry-run only. Real token counts come back with every response. */
const ROUGH_CHARS_PER_TOKEN = 3.5;
const ROUGH_OUTPUT_TOKENS = 1200;

const VALUE_OPTIONS = new Set(["--model", "--effort", "--limit", "--tag", "--concurrency", "--max-tokens", "--cache", "--field-check"]);
const FLAG_OPTIONS = new Set(["--dry-run", "--holdout", "--final", "--resume", "--force"]);

/** An error that would repeat for every post, so the run stops instead of failing 34 times. */
class FatalRunError extends Error {}

function parseArgs(argv: string[]) {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (VALUE_OPTIONS.has(arg)) {
      const value = argv[++index];
      if (value === undefined || value.startsWith("--")) throw new Error(`${arg} needs a value.`);
      values.set(arg, value);
    } else if (FLAG_OPTIONS.has(arg)) {
      flags.add(arg);
    } else {
      throw new Error(`Unknown option ${arg}. See the top of scripts/eval-run.ts for the options.`);
    }
  }
  return { values, flags };
}

function resolveModels(name: string | undefined): string[] {
  if (!name) throw new Error(`Pass --model: one of ${Object.keys(MODEL_ALIASES).join(", ")}, all, or an exact model ID.`);
  if (name === "all") return Object.values(MODEL_ALIASES);
  return name.split(",").map(resolveModel);
}

function positiveInt(text: string | undefined, option: string): number | undefined {
  if (text === undefined) return undefined;
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${option} must be a whole number above 0.`);
  return value;
}

/** Which posts a run covers: a split of the eval posts, or the extra posts of a field check. */
type RunTarget = { split: "tune" | "holdout" } | { fieldCheck: string };

function runFilePath(model: string, effort: Effort, target: RunTarget, tag: string | undefined): string {
  const folder = path.join(process.cwd(), "evals", "runs", EXTRACTION_PROMPT_VERSION);
  if ("fieldCheck" in target) {
    // In a folder of their own, so eval:compare never takes them for a run over the eval posts.
    const name = [target.fieldCheck, model, effort, tag ?? null].filter(Boolean).join(".");
    return path.join(folder, "field-checks", `${name}.json`);
  }
  const name = [model, effort, target.split === "holdout" ? "holdout" : null, tag ?? null].filter(Boolean).join(".");
  return path.join(folder, `${name}.json`);
}

const relative = (filePath: string) => path.relative(process.cwd(), filePath);
const usd = (value: number) => `$${value.toFixed(value < 1 ? 3 : 2)}`;
const thousands = (value: number) => Math.round(value).toLocaleString("en-US");

/** Runs `worker` over the items, at most `limit` at a time. Stops handing out work after a failure. */
async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  let failed = false;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (!failed && next < items.length) {
        const item = items[next++];
        try {
          await worker(item);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    }),
  );
}

/** Sorts an API error into "stop the run" (throws) or "this post failed" (returns the reason). */
function describeFailure(error: unknown, model: string): string {
  if (error instanceof Anthropic.AuthenticationError) {
    throw new FatalRunError(
      `The API did not accept the sign-in (${error.message}). Check it with \`ant auth status\`, or check ANTHROPIC_API_KEY in .env.local.`,
    );
  }
  if (error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError) {
    throw new FatalRunError(`${model} is not available to this account (${error.message}).`);
  }
  if (error instanceof Anthropic.BadRequestError) {
    throw new FatalRunError(`The API rejected the request for ${model}: ${error.message}`);
  }
  if (error instanceof Anthropic.RateLimitError) return "rate limited after retries; run again with --resume";
  if (error instanceof Anthropic.APIConnectionError) return `connection failed: ${error.message}`;
  if (error instanceof Anthropic.APIError) return `API error ${error.status ?? ""}: ${error.message}`.trim();
  if (error instanceof Anthropic.AnthropicError) {
    // Thrown before any request is sent, for example when no sign-in is found.
    throw new FatalRunError(`${error.message}\nSign in with \`ant auth login\`, or set ANTHROPIC_API_KEY in .env.local.`);
  }
  throw error;
}

/** Adds the tokens of an earlier failed attempt to this one. */
function addUsage(before: EvalUsage | undefined, now: EvalUsage): EvalUsage {
  if (!before) return now;
  return {
    input_tokens: before.input_tokens + now.input_tokens,
    output_tokens: before.output_tokens + now.output_tokens,
    thinking_tokens: before.thinking_tokens + now.thinking_tokens,
    cache_creation_input_tokens: before.cache_creation_input_tokens + now.cache_creation_input_tokens,
    cache_read_input_tokens: before.cache_read_input_tokens + now.cache_read_input_tokens,
  };
}

async function runModel(options: {
  client: Anthropic;
  model: string;
  effort: Effort;
  /** Missing for a field check: its posts are in neither split. */
  split: "tune" | "holdout" | undefined;
  cases: { id: number }[];
  texts: Map<number, string>;
  filePath: string;
  resume: boolean;
  concurrency: number;
  maxTokens: number;
  cache: CacheDuration | undefined;
}): Promise<void> {
  const { client, model, effort, split, cases, texts, filePath, maxTokens, cache } = options;

  const done = new Map<number, EvalPrediction>();
  /** Failed attempts from before a --resume: their tokens were paid for, so they stay in the cost. */
  const failedBefore = new Map<number, EvalPrediction>();
  let createdAt = new Date().toISOString();
  if (options.resume && existsSync(filePath)) {
    const previous = loadEvalRun(filePath);
    if (previous.prompt_version !== EXTRACTION_PROMPT_VERSION || previous.schema_version !== EXTRACTION_SCHEMA_VERSION) {
      throw new Error(`${relative(filePath)} was made with another prompt or schema version. Use --force to replace it.`);
    }
    createdAt = previous.created_at;
    for (const prediction of previous.predictions) {
      if (prediction.output !== null && prediction.output !== undefined) done.set(prediction.id, prediction);
      else failedBefore.set(prediction.id, prediction);
    }
  }

  const save = () => {
    const run: EvalRun = {
      model,
      prompt_version: EXTRACTION_PROMPT_VERSION,
      schema_version: EXTRACTION_SCHEMA_VERSION,
      created_at: createdAt,
      effort,
      ...(split ? { split } : {}),
      predictions: cases.flatMap((item) => done.get(item.id) ?? []),
    };
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, `${JSON.stringify(run, null, 2)}\n`);
  };

  const todo = cases.filter((item) => !done.has(item.id));
  console.log(`\n${model}  effort ${effort}  ${todo.length} post(s) to run${done.size > 0 ? `, ${done.size} kept from before` : ""}`);
  const started = Date.now();
  let finished = 0;

  await runPool(todo, options.concurrency, async (item) => {
    const requestStarted = Date.now();
    let prediction: EvalPrediction;
    try {
      const request = buildExtractionRequest({ model, effort, postText: texts.get(item.id) as string, maxTokens, cache });
      // A long answer can take minutes. Streaming keeps the connection alive, and the SDK asks for it above about 21,000 tokens.
      const message =
        maxTokens > DEFAULT_MAX_TOKENS ? await client.messages.stream(request).finalMessage() : await client.messages.create(request);
      const { output, error } = readExtractionResponse(message);
      const before = failedBefore.get(item.id);
      prediction = {
        id: item.id,
        output,
        ...(error ? { error } : {}),
        stop_reason: message.stop_reason,
        usage: addUsage(before?.usage, readUsage(message)),
        latency_ms: Date.now() - requestStarted,
        ...(before ? { attempts: (before.attempts ?? 1) + 1 } : {}),
        ...(maxTokens !== DEFAULT_MAX_TOKENS ? { max_tokens: maxTokens } : {}),
      };
    } catch (error) {
      prediction = { id: item.id, output: null, error: describeFailure(error, model), latency_ms: Date.now() - requestStarted };
    }
    done.set(item.id, prediction);
    save(); // after every post, so a crash loses nothing that was paid for
    finished++;
    console.log(`  ${String(finished).padStart(2)}/${todo.length}  ${item.id}  ${prediction.error ?? "ok"}`);
  });

  const predictions = cases.flatMap((item) => done.get(item.id) ?? []);
  const withUsage = predictions.flatMap((prediction) => prediction.usage ?? []);
  const usable = predictions.filter((prediction) => postExtractionSchema.safeParse(prediction.output).success).length;
  const sum = (pick: (usage: (typeof withUsage)[number]) => number) => withUsage.reduce((total, usage) => total + pick(usage), 0);
  const cost = withUsage.reduce((total, usage) => total + (usageCostUsd(model, usage) ?? 0), 0);
  const perPost = (value: number) => (withUsage.length === 0 ? "–" : thousands(value / withUsage.length));

  console.log(
    `  usable outputs ${usable}/${predictions.length}   ` +
      `input ${perPost(sum((usage) => usage.input_tokens))} tokens a post   ` +
      (cache
        ? `cache written ${perPost(sum((usage) => usage.cache_creation_input_tokens))}, re-read ${perPost(sum((usage) => usage.cache_read_input_tokens))}   `
        : "") +
      `output ${perPost(sum((usage) => usage.output_tokens))} (thinking ${perPost(sum((usage) => usage.thinking_tokens))})   ` +
      `cost ${PRICES[model] ? usd(cost) : "no price on file"}   ${Math.round((Date.now() - started) / 1000)}s`,
  );
  console.log(`  saved ${relative(filePath)}`);
}

async function main() {
  const { values, flags } = parseArgs(process.argv.slice(2));
  const models = resolveModels(values.get("--model"));
  const effort = (values.get("--effort") ?? DEFAULT_EFFORT) as Effort;
  if (!EFFORT_LEVELS.includes(effort)) throw new Error(`--effort must be one of ${EFFORT_LEVELS.join(", ")}.`);
  const limit = positiveInt(values.get("--limit"), "--limit");
  const concurrency = positiveInt(values.get("--concurrency"), "--concurrency") ?? DEFAULT_CONCURRENCY;
  const maxTokens = positiveInt(values.get("--max-tokens"), "--max-tokens") ?? DEFAULT_MAX_TOKENS;
  const cache = values.get("--cache") as CacheDuration | undefined;
  if (cache !== undefined && !CACHE_DURATIONS.includes(cache)) throw new Error(`--cache must be one of ${CACHE_DURATIONS.join(", ")}.`);
  // A run on a few posts gets its own file name, so it is never mistaken for a full run.
  const tag = values.get("--tag") ?? (limit ? `limit${limit}` : undefined);
  if (tag && !/^[a-z0-9-]+$/.test(tag)) throw new Error("--tag may hold lower-case letters, digits and dashes only.");

  const fieldCheckName = values.get("--field-check");
  if (fieldCheckName && flags.has("--holdout")) throw new Error("--field-check has its own posts: leave out --holdout.");
  const split = flags.has("--holdout") ? "holdout" : "tune";
  const target: RunTarget = fieldCheckName ? { fieldCheck: fieldCheckName } : { split };
  if (split === "holdout") {
    if (!flags.has("--final")) {
      throw new Error("The held-out posts are run once, when the prompt is finished. Add --final to confirm that this is that run.");
    }
    if (models.length > 1) throw new Error("Run the held-out posts on the one model that was picked, not on several.");
  }

  const groundTruth = loadGroundTruth();
  let inSplit: { id: number }[];
  if (fieldCheckName) {
    inSplit = loadFieldCheck(fieldCheckName).cases;
    const evalIds = new Set(groundTruth.cases.map((item) => item.id));
    const shared = inSplit.filter((item) => evalIds.has(item.id)).map((item) => item.id);
    if (shared.length > 0) throw new Error(`A field check must not hold eval posts: ${shared.join(", ")}`);
  } else {
    inSplit = groundTruth.cases.filter((item) => item.split === split && item.status === "verified");
  }
  const cases = limit ? inSplit.slice(0, limit) : inSplit;
  if (cases.length === 0) throw new Error("No verified cases in this split.");
  const texts = await loadPostTexts(cases.map((item) => item.id));

  const promptChars = EXTRACTION_SYSTEM_PROMPT.length + JSON.stringify(EXTRACTION_OUTPUT_SCHEMA).length;
  const postChars = cases.reduce((total, item) => total + (texts.get(item.id) as string).length, 0);
  console.log(
    `Prompt ${EXTRACTION_PROMPT_VERSION}, schema ${EXTRACTION_SCHEMA_VERSION}. ` +
      `${cases.length} ${fieldCheckName ? `"${fieldCheckName}" field-check` : split === "holdout" ? "held-out" : "tuning"} post(s), effort ${effort}.`,
  );

  if (flags.has("--dry-run")) {
    const inputTokens = (promptChars * cases.length + postChars) / ROUGH_CHARS_PER_TOKEN;
    const outputTokens = ROUGH_OUTPUT_TOKENS * cases.length;
    console.log(`\nDry run: nothing is sent. Rough sizes, at ${ROUGH_CHARS_PER_TOKEN} characters a token:`);
    console.log(`  prompt and schema  ${thousands(promptChars / ROUGH_CHARS_PER_TOKEN)} tokens, sent with every post`);
    console.log(`  a post             ${thousands(postChars / cases.length / ROUGH_CHARS_PER_TOKEN)} tokens on average`);
    console.log(`  an answer          ${thousands(ROUGH_OUTPUT_TOKENS)} tokens assumed, thinking included\n`);
    let total = 0;
    for (const model of models) {
      const price = PRICES[model];
      const cost = price ? (inputTokens * price.input + outputTokens * price.output) / 1e6 : null;
      total += cost ?? 0;
      console.log(`  ${model.padEnd(20)} ${cost === null ? "no price on file" : usd(cost)}   -> ${relative(runFilePath(model, effort, target, tag))}`);
    }
    console.log(`  ${"total".padEnd(20)} ${usd(total)}`);
    return;
  }

  for (const model of models) {
    const filePath = runFilePath(model, effort, target, tag);
    if (existsSync(filePath) && !flags.has("--resume") && !flags.has("--force")) {
      throw new Error(
        `${relative(filePath)} already exists. Use --resume to run only its failed posts, ` +
          `--tag <name> to keep a second run beside it, or --force to replace it.`,
      );
    }
  }

  const client = createAnthropicClient();

  for (const model of models) {
    await runModel({
      client,
      model,
      effort,
      split: fieldCheckName ? undefined : split,
      cases,
      texts,
      filePath: runFilePath(model, effort, target, tag),
      resume: flags.has("--resume"),
      concurrency,
      maxTokens,
      cache,
    });
  }
  console.log(fieldCheckName ? `\nNext: pnpm eval:field ${fieldCheckName}` : `\nNext: pnpm eval:compare`);
}

main().catch((error) => {
  console.error(error instanceof FatalRunError ? `\nStopped: ${error.message}` : error instanceof Error ? error.message : error);
  process.exit(1);
});
