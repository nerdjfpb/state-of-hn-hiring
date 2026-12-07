import assert from "node:assert/strict";
import { test } from "node:test";
import type Anthropic from "@anthropic-ai/sdk";
import { EXTRACTION_SYSTEM_PROMPT } from "../../src/lib/extraction/prompt";
import { buildExtractionRequest, inlineRefs, readExtractionResponse, readUsage } from "./extract";

/** A response with only the fields the reader looks at. */
function response(fields: Partial<Anthropic.Message>): Anthropic.Message {
  return { content: [], stop_reason: "end_turn", stop_details: null, ...fields } as Anthropic.Message;
}
const text = (value: string) => ({ type: "text", text: value }) as Anthropic.TextBlock;

test("the request holds the prompt, the post fenced in tags, the effort and a JSON schema", () => {
  const request = buildExtractionRequest({ model: "claude-haiku-5-5", effort: "low", postText: "Acme | Remote" });

  assert.equal(request.model, "claude-haiku-5-5");
  assert.equal(request.system, EXTRACTION_SYSTEM_PROMPT);
  assert.deepEqual(request.messages, [{ role: "user", content: "<post>\nAcme | Remote\n</post>" }]);
  assert.equal(request.output_config?.effort, "low");
  assert.equal(request.output_config?.format?.type, "json_schema");
  // Thinking is left to each model, so the same request works on all of them.
  assert.equal("thinking" in request, false);

  const schema = request.output_config?.format?.schema as { properties?: Record<string, unknown> };
  assert.equal(Object.keys(schema.properties ?? {})[0], "is_job_post");
  // The API rejects length and number limits; the SDK must have moved them out of the schema.
  assert.doesNotMatch(JSON.stringify(schema), /"(minLength|minimum|exclusiveMinimum|pattern)":/);
  // The API rejects this schema when it holds references ("compiled grammar is too large").
  assert.doesNotMatch(JSON.stringify(schema), /"\$(ref|defs)":/);
});

test("the system prompt is marked cacheable only when asked", () => {
  const plain = buildExtractionRequest({ model: "claude-haiku-5-5", effort: "low", postText: "x" });
  // Without the option the request is the one every earlier run sent: a plain string.
  assert.equal(typeof plain.system, "string");

  const cached = buildExtractionRequest({ model: "claude-haiku-5-5", effort: "low", postText: "x", cache: "5m" });
  assert.deepEqual(cached.system, [{ type: "text", text: plain.system, cache_control: { type: "ephemeral" } }]);

  const hour = buildExtractionRequest({ model: "claude-haiku-5-5", effort: "low", postText: "x", cache: "1h" });
  assert.deepEqual((hour.system as { cache_control?: unknown }[])[0].cache_control, { type: "ephemeral", ttl: "1h" });
});

test("references in a schema are written out in full", () => {
  const schema = {
    $defs: { name: { type: "string" }, pair: { type: "array", items: { $ref: "#/$defs/name" } } },
    type: "object",
    properties: { first: { $ref: "#/$defs/name" }, both: { $ref: "#/$defs/pair" } },
  };
  assert.deepEqual(inlineRefs(schema), {
    type: "object",
    properties: { first: { type: "string" }, both: { type: "array", items: { type: "string" } } },
  });
  assert.throws(() => inlineRefs({ properties: { a: { $ref: "#/$defs/missing" } } }), /not defined/);
  assert.throws(() => inlineRefs({ $defs: { loop: { items: { $ref: "#/$defs/loop" } } }, $ref: "#/$defs/loop" }), /refers to itself/);
});

test("a response is read as JSON, and a refusal, a cut-off answer or broken JSON gives a reason", () => {
  assert.deepEqual(readExtractionResponse(response({ content: [text('{"is_job_post": false}')] })), {
    output: { is_job_post: false },
  });
  assert.equal(readExtractionResponse(response({ stop_reason: "refusal" })).error, "refused");
  assert.equal(readExtractionResponse(response({ stop_reason: "max_tokens", content: [text('{"is_job')] })).error, "cut off at max_tokens");
  assert.equal(readExtractionResponse(response({})).error, "no text in the response");
  assert.match(readExtractionResponse(response({ content: [text("Sure! Here it is")] })).error ?? "", /^response is not JSON/);
});

test("usage counts thinking tokens and treats missing cache counts as zero", () => {
  const usage = readUsage(
    response({
      usage: { input_tokens: 4300, output_tokens: 900, output_tokens_details: { thinking_tokens: 500 } } as Anthropic.Usage,
    }),
  );
  assert.deepEqual(usage, {
    input_tokens: 4300,
    output_tokens: 900,
    thinking_tokens: 500,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
  });
});
