import assert from "node:assert/strict";
import { test } from "node:test";
import { matchTyped, moveMark } from "./select-keys";

test("the arrows move the mark one step and stop at the ends", () => {
  assert.equal(moveMark("ArrowDown", 0, 5), 1);
  assert.equal(moveMark("ArrowUp", 3, 5), 2);
  assert.equal(moveMark("ArrowDown", 4, 5), 4, "no wrap at the end");
  assert.equal(moveMark("ArrowUp", 0, 5), 0, "no wrap at the start");
});

test("Home, End and the page keys jump", () => {
  assert.equal(moveMark("Home", 17, 30), 0);
  assert.equal(moveMark("End", 2, 30), 29);
  assert.equal(moveMark("PageDown", 2, 30), 12);
  assert.equal(moveMark("PageDown", 25, 30), 29);
  assert.equal(moveMark("PageUp", 4, 30), 0);
});

test("a key that does not move the mark gives null, and so does an empty list", () => {
  assert.equal(moveMark("Enter", 2, 5), null);
  assert.equal(moveMark("a", 2, 5), null);
  assert.equal(moveMark("ArrowDown", 0, 0), null);
});

const NAMES = ["Python", "TypeScript", "React", "PostgreSQL", "Rust", "Redis", "React Native"];

test("one letter finds the next option that starts with it, and walks on when pressed again", () => {
  assert.equal(matchTyped(NAMES, "r", 0), 2); // React
  assert.equal(matchTyped(NAMES, "r", 2), 4); // Rust
  assert.equal(matchTyped(NAMES, "r", 4), 5); // Redis
  assert.equal(matchTyped(NAMES, "r", 6), 2, "after the last one it starts again from the top");
  assert.equal(matchTyped(NAMES, "P", 0), 3, "capital letters do not matter, and the mark itself is skipped");
});

test("more letters narrow the choice and keep the mark while it still fits", () => {
  assert.equal(matchTyped(NAMES, "re", 2), 2, "React still starts with re");
  assert.equal(matchTyped(NAMES, "red", 2), 5);
  assert.equal(matchTyped(NAMES, "react n", 2), 6, "a space is a letter inside a name");
});

test("letters that start no option find nothing", () => {
  assert.equal(matchTyped(NAMES, "z", 0), null);
  assert.equal(matchTyped(NAMES, "", 0), null);
  assert.equal(matchTyped([], "r", 0), null);
});
