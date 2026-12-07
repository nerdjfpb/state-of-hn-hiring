import { readFileSync } from "node:fs";
import { z } from "zod";
import { formatPath } from "./ground-truth";

/** What one request used. `output_tokens` includes `thinking_tokens`. */
const usageSchema = z.strictObject({
  input_tokens: z.number().int().nonnegative(),
  output_tokens: z.number().int().nonnegative(),
  thinking_tokens: z.number().int().nonnegative(),
  cache_creation_input_tokens: z.number().int().nonnegative(),
  cache_read_input_tokens: z.number().int().nonnegative(),
});

/**
 * One model run over the eval posts: what `pnpm eval:run` writes and what
 * `pnpm eval:score` and `pnpm eval:compare` read. `output` is checked against
 * the extraction schema by the scorer, so a bad output counts against the model
 * instead of stopping the run.
 */
export const evalRunSchema = z.strictObject({
  model: z.string().min(1), // exact model ID
  prompt_version: z.string().min(1),
  schema_version: z.string().min(1), // EXTRACTION_SCHEMA_VERSION at run time
  created_at: z.string().min(1), // ISO timestamp
  effort: z.string().min(1).optional(), // the effort setting sent with every request
  split: z.enum(["tune", "holdout"]).optional(), // which cases were run; tune when missing
  predictions: z.array(
    z.strictObject({
      id: z.number().int().positive(), // HN comment ID, matching a ground-truth case
      output: z.unknown(), // the model's extraction; null if the call failed
      error: z.string().optional(), // why there is no output
      stop_reason: z.string().nullable().optional(),
      usage: usageSchema.optional(), // missing when the call itself failed; summed over all attempts
      latency_ms: z.number().nonnegative().optional(), // of the last attempt
      attempts: z.number().int().min(2).optional(), // present when the post was sent more than once (--resume)
      max_tokens: z.number().int().positive().optional(), // present when the last attempt had a raised output limit
    }),
  ),
});

export type EvalRun = z.infer<typeof evalRunSchema>;
export type EvalPrediction = EvalRun["predictions"][number];
export type EvalUsage = z.infer<typeof usageSchema>;

export function loadEvalRun(filePath: string): EvalRun {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`${filePath} could not be read as JSON: ${(error as Error).message}`);
  }
  const result = evalRunSchema.safeParse(parsed);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  ${formatPath(issue.path) || "(file)"}: ${issue.message}`);
    throw new Error(`${filePath} is not a valid run file:\n${lines.join("\n")}`);
  }
  return result.data;
}
