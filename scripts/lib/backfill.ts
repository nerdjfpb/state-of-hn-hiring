/**
 * The parts of the backfill that need no network and no database, so they can be tested.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { postExtractionSchema } from "../../src/lib/extraction/schema";
import { readExtractionResponse } from "./extract";
import { formatPath } from "./ground-truth";
import { PRICES, requestCostUsd, type RequestTokens } from "./prices";

/** sent: in a batch, no answer yet. ok: a valid extraction. invalid: an answer the schema rejects. failed: no answer. */
export type ExtractionStatus = "sent" | "ok" | "invalid" | "failed";

export interface ExtractionResult {
  status: Exclude<ExtractionStatus, "sent">;
  output: unknown;
  error: string | null;
  stopReason: string | null;
  tokens: RequestTokens & { thinking: number };
}

const NO_TOKENS = { input: 0, output: 0, thinking: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 };

/** A batch request is matched to its answer by this ID. The API allows letters, digits, "_" and "-". */
export function customIdFor(postId: number): string {
  return `post-${postId}`;
}

export function postIdFrom(customId: string): number | null {
  const match = /^post-(\d+)$/.exec(customId);
  return match ? Number(match[1]) : null;
}

/** Reads the value of --posts: post IDs with commas between them. */
export function parsePostIds(text: string): number[] {
  const ids = text.split(",").map((part) => part.trim());
  const bad = ids.find((id) => !/^\d+$/.test(id));
  if (bad !== undefined) throw new Error(`--posts takes post IDs with commas between them; "${bad}" is not an ID.`);
  return [...new Set(ids.map(Number))];
}

export function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let start = 0; start < items.length; start += size) groups.push(items.slice(start, start + size));
  return groups;
}

export function tokensOf(message: Anthropic.Message): ExtractionResult["tokens"] {
  const usage = message.usage;
  const written = usage.cache_creation_input_tokens ?? 0;
  const written1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  return {
    input: usage.input_tokens,
    output: usage.output_tokens,
    thinking: usage.output_tokens_details?.thinking_tokens ?? 0,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    cacheWrite1h: written1h,
    // Whatever the API does not report as a 1-hour write was a 5-minute write.
    cacheWrite5m: Math.max(0, written - written1h),
  };
}

/** Sorts one answer into ok, invalid or failed. The same check for a live request and a batch result. */
export function readMessage(message: Anthropic.Message): ExtractionResult {
  const tokens = tokensOf(message);
  const { output, error } = readExtractionResponse(message);
  if (error !== undefined) return { status: "failed", output: null, error, stopReason: message.stop_reason, tokens };
  const parsed = postExtractionSchema.safeParse(output);
  if (parsed.success) return { status: "ok", output: parsed.data, error: null, stopReason: message.stop_reason, tokens };
  const issues = parsed.error.issues.map((issue) => `${formatPath(issue.path) || "(root)"}: ${issue.message}`);
  return { status: "invalid", output, error: issues.join("; "), stopReason: message.stop_reason, tokens };
}

/** One line of a batch's result file. */
export function readBatchResult(result: Anthropic.Messages.Batches.MessageBatchResult): ExtractionResult {
  if (result.type === "succeeded") return readMessage(result.message);
  const error = result.type === "errored" ? `${result.error.error.type}: ${result.error.error.message}` : result.type;
  return { status: "failed", output: null, error, stopReason: null, tokens: NO_TOKENS };
}

/**
 * Share of a request's input that is the same for every post (the rules and the
 * schema). Measured as the size of the cache entry against a request's whole input:
 * 6,495 of 6,950 tokens on prompt v4, 7,047 of 7,450 on prompt v5.
 */
export const SHARED_PROMPT_SHARE = 0.946;

/**
 * What a run would cost, from the token sizes an eval run measured for the same setup.
 * `cacheHitRate` is the share of requests that read the shared prompt from the cache;
 * the others write it. Leave it out for a run without caching.
 */
export function estimateCostUsd(options: {
  model: string;
  posts: number;
  inputTokens: number;
  outputTokens: number;
  batch: boolean;
  cache?: "5m" | "1h";
  cacheHitRate?: number;
}): number | null {
  if (!PRICES[options.model]) return null;
  const shared = options.cache ? options.inputTokens * SHARED_PROMPT_SHARE : 0;
  const hit = options.cacheHitRate ?? 0;
  const perPost = requestCostUsd(
    options.model,
    {
      input: options.inputTokens - shared,
      output: options.outputTokens,
      cacheRead: shared * hit,
      cacheWrite5m: options.cache === "5m" ? shared * (1 - hit) : 0,
      cacheWrite1h: options.cache === "1h" ? shared * (1 - hit) : 0,
    },
    { batch: options.batch },
  );
  return perPost === null ? null : perPost * options.posts;
}
