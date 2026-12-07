import assert from "node:assert/strict";
import { test } from "node:test";
import { metrics } from "../metrics/files";
import { CARD_COPY } from "./copy";

const words = (sentence: string) => sentence.trim().split(/\s+/).length;

test("every metric has a short title and a line of at most 12 words", () => {
  assert.deepEqual(Object.keys(CARD_COPY).sort(), Object.keys(metrics).sort());
  for (const [id, copy] of Object.entries(CARD_COPY)) {
    assert.ok(words(copy.line) <= 12, `${id}: "${copy.line}" has ${words(copy.line)} words`);
    assert.ok(copy.title.length <= 40, `${id}: the title is long for a chart header`);
  }
});
