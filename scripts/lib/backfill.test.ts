import assert from "node:assert/strict";
import { test } from "node:test";
import type Anthropic from "@anthropic-ai/sdk";
import { chunk, customIdFor, estimateCostUsd, parsePostIds, postIdFrom, readBatchResult, readMessage } from "./backfill";
import { requestCostUsd } from "./prices";

const NON_JOB = {
  is_job_post: false,
  company: { name: null, url: null, description: null, industry: "not_stated" },
  funding_stage: "not_stated",
  yc_batch: null,
  profitable_stated: false,
  contact_type: "not_stated",
  ai_tool_use: "not_stated",
  company_stack: [],
  roles: [],
};

function message(text: string, usage: Record<string, unknown> = {}, stopReason = "end_turn"): Anthropic.Message {
  return {
    content: [{ type: "text", text }],
    stop_reason: stopReason,
    usage: { input_tokens: 400, output_tokens: 500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, ...usage },
  } as unknown as Anthropic.Message;
}

test("a post ID survives the trip through a batch's custom_id", () => {
  assert.equal(customIdFor(46110204), "post-46110204");
  assert.equal(postIdFrom("post-46110204"), 46110204);
  assert.equal(postIdFrom("something-else"), null);
  assert.match(customIdFor(1), /^[a-zA-Z0-9_-]{1,64}$/); // the shape the API accepts
});

test("posts are split into batches without losing or repeating one", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 2), []);
});

test("an answer is valid, rejected by the schema, or failed", () => {
  assert.equal(readMessage(message(JSON.stringify(NON_JOB))).status, "ok");

  const rejected = readMessage(message(JSON.stringify({ ...NON_JOB, is_job_post: true }))); // a job post with no role
  assert.equal(rejected.status, "invalid");
  assert.match(rejected.error ?? "", /at least one role/);
  assert.notEqual(rejected.output, null); // kept, so it can be looked at

  const cutOff = readMessage(message("{", {}, "max_tokens"));
  assert.equal(cutOff.status, "failed");
  assert.equal(cutOff.tokens.output, 500); // a failed answer was still paid for
});

test("cache writes are split into 5-minute and 1-hour tokens", () => {
  const oneHour = readMessage(
    message(JSON.stringify(NON_JOB), { cache_creation_input_tokens: 7000, cache_creation: { ephemeral_1h_input_tokens: 7000, ephemeral_5m_input_tokens: 0 } }),
  );
  assert.deepEqual([oneHour.tokens.cacheWrite1h, oneHour.tokens.cacheWrite5m], [7000, 0]);
  const unsplit = readMessage(message(JSON.stringify(NON_JOB), { cache_creation_input_tokens: 7000 }));
  assert.deepEqual([unsplit.tokens.cacheWrite1h, unsplit.tokens.cacheWrite5m], [0, 7000]);
});

test("a batch line that is not an answer counts as failed, with the reason", () => {
  assert.equal(readBatchResult({ type: "expired" }).error, "expired");
  const errored = readBatchResult({
    type: "errored",
    error: { type: "error", request_id: null, error: { type: "overloaded_error", message: "busy" } },
  } as Anthropic.Messages.Batches.MessageBatchResult);
  assert.deepEqual([errored.status, errored.error], ["failed", "overloaded_error: busy"]);
});

test("the batch discount halves every kind of token, and a 1-hour cache write costs twice the input price", () => {
  const tokens = { input: 1_000_000, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 };
  assert.equal(requestCostUsd("claude-opus-5-5", tokens), 4);
  assert.equal(requestCostUsd("claude-opus-5-5", tokens, { batch: true }), 2);
  assert.equal(requestCostUsd("claude-opus-5-5", { ...tokens, input: 0, cacheWrite1h: 1_000_000 }), 8);
  assert.equal(requestCostUsd("claude-opus-5-5", { ...tokens, input: 0, cacheRead: 1_000_000 }), 0.2);
  assert.equal(requestCostUsd("no-such-model", tokens), null);
});

test("caching pays only when enough requests read the cache", () => {
  const base = { model: "claude-opus-5-5", posts: 1000, inputTokens: 7420, outputTokens: 536, batch: true } as const;
  const plain = estimateCostUsd(base) as number;
  const allHit = estimateCostUsd({ ...base, cache: "1h", cacheHitRate: 1 }) as number;
  const noneHit = estimateCostUsd({ ...base, cache: "1h", cacheHitRate: 0 }) as number;
  assert.ok(allHit < plain && plain < noneHit);
  assert.ok(Math.abs(plain - 20.2) < 0.1); // $0.0202 a post, as measured on prompt v5
});

test("--posts takes IDs with commas, drops repeats and rejects anything else", () => {
  assert.deepEqual(parsePostIds("43893004, 47606585,43893004"), [43893004, 47606585]);
  assert.throws(() => parsePostIds("43893004,abc"), /not an ID/);
  assert.throws(() => parsePostIds(""), /not an ID/);
});
