/**
 * What can be checked of the link preview pictures without Next.js.
 *
 * previews.ts itself cannot be loaded here: it calls the headline functions
 * of the page files, and those load the font of the site through Next.js,
 * which only works inside a Next.js build. So this file reads the sources as
 * text. The build is the other half of the check: it draws every card, and it
 * fails on a page that names a card that does not exist.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { plain, wordsOf } from "@/lib/dashboard/emphasis";
import { OVERVIEW, SECTIONS } from "@/lib/dashboard/filters";
import { SITE } from "./pages";

const SOURCE = join(process.cwd(), "src");
const APP = join(SOURCE, "app");

/** Every page.tsx under a folder, as paths from src/app. */
function pagesIn(folder: string): string[] {
  return readdirSync(join(APP, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? pagesIn(path) : entry.name === "page.tsx" ? [path] : [];
  });
}

/** The names of the cards: one a tab, and the pages listed by hand in previews.ts. */
function cardNames(): string[] {
  const listed = readFileSync(join(SOURCE, "components", "site", "previews.ts"), "utf8").matchAll(/^ {2}"?([a-z-]+)"?: \{ tab: "/gm);
  return [...[OVERVIEW, ...SECTIONS].map((section) => section.id), ...[...listed].map((match) => match[1])];
}

test("a headline is cut into words, and punctuation stays on the word it touches", () => {
  assert.deepEqual(wordsOf("Pay rose to {$185K}, with staff"), [
    [{ text: "Pay", key: false }],
    [{ text: "rose", key: false }],
    [{ text: "to", key: false }],
    [
      { text: "$185K", key: true },
      { text: ",", key: false },
    ],
    [{ text: "with", key: false }],
    [{ text: "staff", key: false }],
  ]);
  // A mark over several words colours each of them.
  assert.deepEqual(wordsOf("Learn. {Match more jobs.}"), [[{ text: "Learn.", key: false }], [{ text: "Match", key: true }], [{ text: "more", key: true }], [{ text: "jobs.", key: true }]]);
  // No word is lost: put together again, the words are the sentence.
  for (const sentence of ["{20% fewer} companies are hiring, each with as many roles as before", "“agentic” is in {9.4%} of 2026 job posts, up from 3.9%", "No figure here"]) {
    const again = wordsOf(sentence).map((word) => word.map((run) => run.text).join("")).join(" ");
    assert.equal(again, plain(sentence));
  }
});

test("every page of the site names one card, and the card exists", () => {
  const cards = cardNames();
  assert.equal(new Set(cards).size, cards.length, "no card is listed twice");
  const pages = pagesIn(".").filter((page) => !page.startsWith("dev"));
  assert.ok(pages.length >= 7);
  const used = new Set<string>();
  for (const page of pages) {
    const source = readFileSync(join(APP, page), "utf8");
    // The card is the first thing in the brackets. A chart page names its address after it: previewMeta(section.id, address).
    const named = [...source.matchAll(/previewMeta\(([^)]+)\)/g)].map((match) => match[1].split(",")[0].trim());
    assert.equal(named.length, 1, `${page} names one card`);
    // A name is typed ("pay") or comes from the list of tabs (OVERVIEW.id, section.id).
    const typed = named[0].match(/^"([^"]+)"$/);
    if (typed) {
      assert.ok(cards.includes(typed[1]), `${page}: no card "${typed[1]}"`);
      used.add(typed[1]);
    } else assert.match(named[0], /^(OVERVIEW|section)\.id$/, page);
  }
  // The other way round: a card listed by hand belongs to a page.
  for (const card of cards.filter((card) => ![OVERVIEW, ...SECTIONS].some((section) => section.id === card))) assert.ok(used.has(card), `no page uses the card "${card}"`);
});

test("the address on a card is the address the tags point to", () => {
  // One constant holds both. The card prints the host; the layout puts the full address in front of every picture.
  assert.equal(new URL(SITE.url).host, SITE.host);
  assert.equal(new URL(SITE.url).protocol, "https:");
  assert.match(readFileSync(join(APP, "layout.tsx"), "utf8"), /metadataBase: new URL\(SITE\.url\)/);
  assert.match(readFileSync(join(SOURCE, "components", "site", "previews.ts"), "utf8"), /site: SITE\.host/);
  // The two names: the browser title of the first page has both, and no year typed by hand.
  assert.ok(readFileSync(join(APP, "layout.tsx"), "utf8").includes("default: `${SITE.name} — ${SITE.subject} (${dataYears()})`, template: `%s | ${SITE.name}`"));
  assert.ok(!/\d/.test(SITE.name + SITE.subject), "a year in a name goes stale");
});
