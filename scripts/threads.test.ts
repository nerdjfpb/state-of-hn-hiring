/**
 * Tests for reading a thread's month from its title.
 *
 *   pnpm test
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { threadMonth } from "./threads";

test("the month of a hiring thread comes from its title", () => {
  assert.equal(threadMonth("Ask HN: Who is hiring? (May 2019)"), "2019-05-01");
  assert.equal(threadMonth("Ask HN: Who is Hiring? (december 2011)"), "2011-12-01");
  assert.equal(threadMonth("  Ask HN: Who is hiring? (January 2026) "), "2026-01-01");
});

test("the account's other threads are not hiring threads", () => {
  assert.equal(threadMonth("Ask HN: Who wants to be hired? (May 2019)"), null);
  assert.equal(threadMonth("Ask HN: Freelancer? Seeking freelancer? (May 2019)"), null);
  assert.equal(threadMonth("Ask HN: Who is hiring? (Maybe 2019)"), null);
  assert.equal(threadMonth("Ask HN: Who is hiring?"), null);
});
