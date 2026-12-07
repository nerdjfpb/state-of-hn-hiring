/**
 * One extraction request: the same request for the eval runner now and the
 * backfill later, so the eval measures exactly what the backfill will send.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { EXTRACTION_SYSTEM_PROMPT, extractionUserMessage } from "../../src/lib/extraction/prompt";
import { postExtractionSchema } from "../../src/lib/extraction/schema";
import type { EvalUsage } from "./eval-run";

export const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORT_LEVELS)[number];

type JsonSchema = { [key: string]: unknown };

/**
 * Writes every `$ref` out in full and drops `$defs`.
 *
 * The SDK shares repeated parts of the schema through references. The API then
 * rejects this schema with "The compiled grammar is too large"; the same schema
 * written out in full is accepted (tried on 2026-12-05). The schema has no part
 * that contains itself, so writing it out always ends.
 */
export function inlineRefs(schema: JsonSchema): JsonSchema {
  const definitions = (schema.$defs ?? {}) as Record<string, unknown>;
  const resolve = (node: unknown, depth: number): unknown => {
    if (depth > 50) throw new Error("The schema refers to itself; it cannot be written out in full.");
    if (Array.isArray(node)) return node.map((item) => resolve(item, depth + 1));
    if (node === null || typeof node !== "object") return node;
    const entries = Object.entries(node);
    const ref = (node as JsonSchema).$ref;
    if (typeof ref === "string") {
      const name = ref.replace("#/$defs/", "");
      if (!(name in definitions)) throw new Error(`The schema refers to ${ref}, which is not defined.`);
      return resolve(definitions[name], depth + 1);
    }
    return Object.fromEntries(entries.filter(([key]) => key !== "$defs").map(([key, value]) => [key, resolve(value, depth + 1)]));
  };
  return resolve(schema, 0) as JsonSchema;
}

/**
 * The JSON schema the API holds the answer to. The SDK builds it from the Zod
 * schema and drops what the API cannot enforce (patterns, minimum lengths,
 * cross-field rules); those are checked afterwards against the Zod schema.
 */
export const EXTRACTION_OUTPUT_SCHEMA = inlineRefs(zodOutputFormat(postExtractionSchema).schema);

/**
 * The most tokens one answer may use, thinking included. An answer is about 600
 * tokens; the rest is room to think. At effort `max` a model can use it all up
 * before it answers, and the answer is then cut off.
 */
export const DEFAULT_MAX_TOKENS = 16000;

export const CACHE_DURATIONS = ["5m", "1h"] as const;
export type CacheDuration = (typeof CACHE_DURATIONS)[number];

export function buildExtractionRequest(options: {
  model: string;
  effort: Effort;
  postText: string;
  maxTokens?: number;
  /**
   * Marks the system prompt as cacheable. It is the same for every post, so after the
   * first request the API re-reads it at a fraction of the input price. "5m" and "1h"
   * are how long an unused cache entry is kept; a write for "1h" costs more.
   */
  cache?: CacheDuration;
}): Anthropic.MessageCreateParamsNonStreaming {
  const system: Anthropic.MessageCreateParamsNonStreaming["system"] = options.cache
    ? [
        {
          type: "text",
          text: EXTRACTION_SYSTEM_PROMPT,
          cache_control: options.cache === "1h" ? { type: "ephemeral", ttl: "1h" } : { type: "ephemeral" },
        },
      ]
    : EXTRACTION_SYSTEM_PROMPT;
  return {
    model: options.model,
    max_tokens: options.maxTokens ?? DEFAULT_MAX_TOKENS,
    // No `thinking` field: every current model then decides for itself how much to think,
    // and `effort` is the one knob that is set the same for all of them.
    system,
    messages: [{ role: "user", content: extractionUserMessage(options.postText) }],
    output_config: { effort: options.effort, format: { type: "json_schema", schema: EXTRACTION_OUTPUT_SCHEMA } },
  };
}

/** The JSON in a response, or the reason there is none. The scorer checks it against the schema. */
export function readExtractionResponse(message: Anthropic.Message): { output: unknown; error?: string } {
  if (message.stop_reason === "refusal") {
    return { output: null, error: `refused${message.stop_details?.category ? ` (${message.stop_details.category})` : ""}` };
  }
  if (message.stop_reason === "max_tokens") return { output: null, error: "cut off at max_tokens" };
  const text = message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  if (text.trim() === "") return { output: null, error: "no text in the response" };
  try {
    return { output: JSON.parse(text) };
  } catch (error) {
    return { output: null, error: `response is not JSON: ${(error as Error).message}` };
  }
}

export function readUsage(message: Anthropic.Message): EvalUsage {
  return {
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
    thinking_tokens: message.usage.output_tokens_details?.thinking_tokens ?? 0,
    cache_creation_input_tokens: message.usage.cache_creation_input_tokens ?? 0,
    cache_read_input_tokens: message.usage.cache_read_input_tokens ?? 0,
  };
}
