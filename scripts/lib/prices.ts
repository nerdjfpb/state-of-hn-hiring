/**
 * API list prices, shared by the backfill and the eval scripts.
 * USD per million tokens. Checked 2026-12-05 against Anthropic's published prices.
 */
export interface ModelPrice {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
}

export const PRICES: Record<string, ModelPrice> = {
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2, cacheWrite5m: 10, cacheWrite1h: 16 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite5m: 5, cacheWrite1h: 8 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite5m: 2.5, cacheWrite1h: 4 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite5m: 0.125, cacheWrite1h: 0.2 },
};

/** The Message Batches API charges half the list price. */
export const BATCH_DISCOUNT = 0.5;

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number; // includes thinking tokens
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
}

/** Cost of one request at list price, or null when the model has no price on file. */
export function usageCostUsd(model: string, usage: TokenUsage): number | null {
  const price = PRICES[model];
  if (!price) return null;
  return (
    (usage.input_tokens * price.input +
      usage.output_tokens * price.output +
      usage.cache_read_input_tokens * price.cacheRead +
      usage.cache_creation_input_tokens * price.cacheWrite5m) /
    1e6
  );
}

/** The tokens of one request, with cache writes split by how long the entry is kept. */
export interface RequestTokens {
  input: number; // input that was neither read from nor written to the cache
  output: number; // includes thinking tokens
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
}

/**
 * Cost of one request, or null when the model has no price on file. The batch
 * discount applies to every kind of token, cache reads and writes included.
 */
export function requestCostUsd(model: string, tokens: RequestTokens, options: { batch?: boolean } = {}): number | null {
  const price = PRICES[model];
  if (!price) return null;
  const listPrice =
    (tokens.input * price.input +
      tokens.output * price.output +
      tokens.cacheRead * price.cacheRead +
      tokens.cacheWrite5m * price.cacheWrite5m +
      tokens.cacheWrite1h * price.cacheWrite1h) /
    1e6;
  return options.batch ? listPrice * BATCH_DISCOUNT : listPrice;
}
