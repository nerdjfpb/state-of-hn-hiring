/**
 * Lists the prompt's quoted examples that appear word for word in an eval post.
 *
 *   pnpm eval:leaks
 *
 * Run it after every prompt change and before `pnpm eval:run`. An example
 * copied from a held-out post tells the model the answer to a post it is meant
 * to meet unprepared, so the held-out score stops being honest. Everyday words
 * ("Series A", "Software Engineer") will show up too: judge each line.
 * It prints the example and a count, never the post. Needs DATABASE_URL.
 */
import { EXTRACTION_PROMPT_VERSION, EXTRACTION_SYSTEM_PROMPT } from "../src/lib/extraction/prompt";
import { loadGroundTruth } from "./lib/ground-truth";
import { loadPostTexts } from "./lib/posts";

const MIN_EXAMPLE_LENGTH = 6;

async function main() {
  const cases = loadGroundTruth().cases;
  const texts = await loadPostTexts(cases.map((item) => item.id));
  const pattern = new RegExp(`"([^"\\n]{${MIN_EXAMPLE_LENGTH},})"`, "g");
  const examples = [...new Set([...EXTRACTION_SYSTEM_PROMPT.matchAll(pattern)].map((match) => match[1]))];

  const rows = examples
    .map((example) => {
      const needle = example.toLowerCase();
      const count = (split: string) =>
        cases.filter((item) => item.split === split && (texts.get(item.id) as string).toLowerCase().includes(needle)).length;
      return { example, holdout: count("holdout"), tune: count("tune") };
    })
    .filter((row) => row.holdout + row.tune > 0)
    .sort((a, b) => b.holdout - a.holdout || b.tune - a.tune);

  console.log(`Prompt ${EXTRACTION_PROMPT_VERSION}: ${examples.length} quoted examples of ${MIN_EXAMPLE_LENGTH}+ characters, ${rows.length} found in an eval post.\n`);
  const width = Math.max(7, ...rows.map((row) => row.example.length + 2));
  console.log(`${"Example".padEnd(width)}  Held-out posts  Tuning posts`);
  for (const row of rows) {
    console.log(`${`"${row.example}"`.padEnd(width)}  ${String(row.holdout).padStart(14)}  ${String(row.tune).padStart(12)}`);
  }
  const inHoldout = rows.filter((row) => row.holdout > 0).length;
  console.log(
    `\n${inHoldout} example(s) appear in a held-out post. Everyday job-post words are fine; ` +
      `a phrase that is particular to one post should be replaced with a made-up one.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
