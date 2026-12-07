/**
 * The README is read by people who never open the site, so it is held to the
 * same rule as a page: what it says has to be true of the files beside it.
 *
 * A README cannot work its numbers out, so they are typed. These tests fail
 * when a typed number, a path or a command no longer matches the repository:
 * after a new month of posts, the README is updated in the same change.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { builtCounts, CHECK, PROOF, READING, whole } from "./built";

const root = process.cwd();
const readme = readFileSync(path.join(root, "README.md"), "utf8");

test("every path the README names is in the repository", () => {
  // Links, pictures, code spans and commands alike: anything that starts with a folder of this repository.
  const paths = [...readme.matchAll(/(?<![\w/.-])((?:scripts|db|evals|src|docs)\/[\w./-]*)/g)].map((match) => match[1].replace(/\.+$/, ""));
  assert.ok(paths.length > 20, "the README points to its code and its proof");
  for (const file of new Set(paths)) assert.ok(existsSync(path.join(root, file)), `${file} is gone: the README names it`);
  // The proof the site links to is the proof the README links to.
  for (const file of Object.values(PROOF)) assert.ok(readme.includes(`(${file})`), `the README does not link to ${file}`);
});

test("every command in the README is a script of this project", () => {
  const scripts = Object.keys(JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).scripts);
  const named = [...readme.matchAll(/\bpnpm ([a-z][a-z:-]*)/g)].map((match) => match[1]);
  assert.ok(named.length > 10, "the README shows how to run the project");
  for (const name of new Set(named)) assert.ok(name === "install" || scripts.includes(name), `pnpm ${name} is not a script in package.json`);
});

test("the numbers in the README are the numbers of the data", () => {
  const counts = builtCounts();
  const says = [
    `${whole(counts.jobPosts)} job posts`,
    `${whole(counts.roles)} roles`,
    `${counts.threads} monthly threads, ${counts.firstMonth} to ${counts.lastMonth}`,
    `${counts.queries} SQL queries`,
    `${whole(READING.posts)} comments`,
    // Every comment read is a job post or it is not: the two parts add up to the whole.
    `${whole(READING.posts)} comments: ${whole(counts.jobPosts)} job posts and ${whole(READING.posts - counts.jobPosts)} comments that are not job posts`,
    `$${READING.costUsd.toFixed(2)}`,
    `cut the bill by ${READING.cacheSavedPercent}%`,
    `${READING.model} reads`,
    `${CHECK.barsMet} of ${CHECK.bars} accuracy targets`,
    `${CHECK.barsMet} of ${CHECK.bars} bars are met`,
    `${CHECK.labelled} posts were labelled by hand`,
    `${CHECK.labelled - CHECK.heldOut} of them were used to tune the prompt`,
    `The other ${CHECK.heldOut} were held out`,
  ];
  if (counts.payShown !== null) says.push(`Only ${Math.round(counts.payShown)}% of ${counts.year} roles state pay`);
  for (const words of says) assert.ok(readme.includes(words), `the README no longer says "${words}"`);

  // The open month is named while its thread is open, and not a day longer.
  if (counts.open) assert.ok(readme.includes(`${counts.open.month} is still open: its thread was read up to ${counts.open.readUpTo}`), "the README does not say how far the open month was read");
  else assert.ok(!readme.includes("is still open"), "the README calls a closed month open");
});

test("the score table in the README is the held-out report", () => {
  // The report has one row a field: | field | scored on | bar | score |. A field with no bar has a dash for it.
  const report = readFileSync(path.join(root, PROOF.holdoutReport), "utf8");
  const rows = [...report.matchAll(/^\| (\S+)\s+\|\s+(?:accuracy|f1) \|\s+(\d+%) \|\s+([\d.]+%)(?: !)? \|$/gm)];
  assert.equal(rows.length, CHECK.bars);
  for (const [, field, bar, score] of rows) {
    // In the README: | Plain name (`field`) | bar | score |
    const row = new RegExp(`\\(\`${field.replace(/\./g, "\\.")}\`\\)\\s*\\|\\s*${bar}\\s*\\|\\s*${score.replace(".", "\\.")}\\s*\\|`);
    assert.match(readme, row, `the README does not give ${field} as ${score} against a bar of ${bar}`);
  }
});
