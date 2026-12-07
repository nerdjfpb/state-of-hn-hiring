/**
 * The "How it was built" page: how a forum thread becomes a chart.
 *
 * Three parts, top to bottom:
 *
 *   1. The scene       one real job post, followed through the seven steps of
 *                      the build in an isometric picture that plays
 *                      (built-scene.tsx).
 *   2. Three numbers   what was read, how it was checked, what it cost.
 *   3. The stack       each tool under the step of the scene it works in, with
 *                      one line on what it does here.
 *   4. The limits      what these numbers cannot say, in four short notes.
 *
 * The page is short on purpose: it shows the build at a glance, and the
 * detail of each step is in the README of the repository. It has three links
 * out of the site, each to the proof of a claim: the post the scene follows,
 * on Hacker News; the score of the check, field by field; and the queries. The
 * last two are files in the repository (PROOF in lib/dashboard/built.ts). Its
 * numbers come from lib/dashboard/built.ts.
 *
 * Until 2026-12-07 the first part was a line of six steps. The scene took its
 * place on the user's call, after the two stood side by side.
 */
import type { ReactNode } from "react";
import { BuiltScene } from "@/components/sections/built-scene";
import { REPOSITORY } from "@/components/site/pages";
import { Marked } from "@/components/tally/marked";
import { PageHead } from "@/components/tally/page-head";
import { CardHead, Night, Sheet } from "@/components/tally/surface";
import { builtHeadline, CHECK, PROOF, READING, whole, type BuiltCounts } from "@/lib/dashboard/built";
import { SCENE_STEPS, type ExampleCounts } from "@/lib/dashboard/built-example";
import { key } from "@/lib/dashboard/emphasis";
import { sectionHref } from "@/lib/dashboard/filters";

interface Tool {
  name: string;
  /** What it does here, in one or two short sentences. */
  does: string;
  /** Where to see it, in the repository. */
  link?: { href: string; label: string };
}

const LINK = "text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent";

/** The tools of the build, under the step of the scene each one works in. */
const toolsOf = (counts: BuiltCounts): Record<(typeof SCENE_STEPS)[number], Tool[]> => ({
  Collect: [{ name: "Hacker News Search API", does: "By Algolia. One call returns a whole thread." }],
  Store: [{ name: "Neon Postgres", does: "Keeps the posts, the model’s answers and the cleaned tables. The live site never asks it." }],
  Read: [
    { name: READING.model, does: `Picked after ${READING.modelsTried} models read the same labelled posts.` },
    { name: "Message Batches API", does: "Half the price, because nobody waits for the answer." },
    { name: "Prompt caching", does: `The rules are the same for every post, so they are paid in full once. It cut the bill by ${READING.cacheSavedPercent}%.` },
  ],
  Check: [
    { name: "Zod", does: "One schema checks both the hand labels and the model’s answers." },
    { name: "A scoring script", does: `Scores a model against the ${CHECK.labelled} hand-labelled posts, field by field.` },
  ],
  Clean: [
    { name: "TypeScript and SQL", does: "Rules in code, with no model. Changing a rule costs nothing." },
    { name: "ECB reference rates", does: "Pay in another currency becomes US dollars, at the average rate of the month it was posted in." },
  ],
  Count: [{ name: "SQL", does: `${counts.queries} queries. Each saved file carries the query that made it.`, link: { href: `${REPOSITORY}/tree/main/${PROOF.queries}`, label: "Browse the queries" } }],
  Show: [
    { name: "Next.js 16 and React 19", does: "Every page is built once and served as a file." },
    { name: "Tailwind CSS 4", does: "The styles of every page." },
    { name: "HTML, CSS and SVG", does: "Every chart is drawn by hand. There is no chart library." },
  ],
});

/** The tools that belong to no single step. */
const ALL_ALONG: Tool[] = [
  { name: "Claude Code", does: "The pair programmer of the whole build." },
  { name: "Gemini Neon", does: "Helped with the ideas, the thinking and the rechecking." },
  { name: "TypeScript", does: "One language, from the fetch to the page." },
];

/** The number of a step, in a filled circle. With no number it is a ring: the tools of no single step. */
function Node({ children }: { children?: ReactNode }) {
  return (
    <span aria-hidden className={`num flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] leading-none font-medium ${children ? "bg-ink text-sheet" : "border-2 border-ink-3/55"}`}>
      {children}
    </span>
  );
}

/**
 * What the numbers of the site cannot say. Each note is one limit and what was
 * done about it. The open month is counted as it stands and marked in words,
 * as on every chart page: no month is dropped to make a figure look finished.
 */
const limitsOf = (counts: BuiltCounts): [string, string][] => [
  ["One forum", "Every number comes from one monthly thread on Hacker News. Most who post there are startups and software companies, many in the US and Europe. It is not the whole job market."],
  [
    "Pay is what a post states",
    `${counts.payShown === null ? "Few" : `Only ${Math.round(counts.payShown)}% of`} ${counts.year} roles state pay, and a company chooses whether to. The figure is the middle of the stated range in US dollars, with no equity and no bonus.`,
  ],
  [
    "The newest month",
    counts.open
      ? `${counts.open.month} is still open: its thread was read up to ${counts.open.readUpTo}. It is counted as it stands and marked “so far”.`
      : "A thread takes posts for two weeks. A month that is still open is counted as it stands and marked “so far”.",
  ],
  ["A model reads free text", `So a field can be wrong. The reading was checked against ${CHECK.labelled} hand-labelled posts, ${CHECK.heldOut} of them never seen by the prompt. Names are cleaned by rules in code.`],
];

export function Built({ counts, example }: { counts: BuiltCounts; example: ExampleCounts }) {
  const TOOLS = toolsOf(counts);
  return (
    <>
      <PageHead
        title={builtHeadline(counts)}
        line="Every month Hacker News runs one thread of job posts, written as free text. A language model reads each post into fields, hand-labelled posts check its work, and SQL does the counting."
      />

      {/* 1. The scene. It runs in the browser, so everything it shows is counted here and handed over. */}
      <BuiltScene
        counts={example}
        threads={counts.threads}
        firstMonth={counts.firstMonth}
        lastMonth={counts.lastMonth}
        posts={READING.posts}
        costUsd={READING.costUsd}
        labelled={CHECK.labelled}
        queries={counts.queries}
        chartHref={sectionHref("tech")}
      />

      {/* 2. Three numbers. The check is the black card: it is what makes the rest worth trusting. */}
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Sheet>
          <p className="text-[13px] leading-snug text-ink-2">Roles found</p>
          <p className="figure mt-3 text-[48px] text-ink">{whole(counts.roles)}</p>
          <p className="mt-3 text-[13px] leading-snug text-ink-2">
            <Marked text={`in ${key(`${whole(counts.jobPosts)} job posts`)}, from ${counts.firstMonth} to ${counts.lastMonth}.`} />
          </p>
        </Sheet>
        <Night>
          <p className="text-[13px] leading-snug text-ink-2">Checked by hand</p>
          <p className="figure mt-3 text-[48px] text-ink">
            {CHECK.barsMet} of {CHECK.bars}
          </p>
          <p className="mt-3 text-[13px] leading-snug text-ink-2">
            <Marked text={`accuracy targets met on ${key(`${CHECK.heldOut} posts`)} the prompt never saw. The one miss is ${CHECK.missed}, which has a single labelled example among those posts.`} />
          </p>
          <p className="mt-3 text-[13px] leading-snug">
            <a href={`${REPOSITORY}/blob/main/${PROOF.holdoutReport}`} rel="noreferrer" className={LINK}>
              See the score, field by field <span aria-hidden>→</span>
            </a>
          </p>
        </Night>
        <Sheet>
          <p className="text-[13px] leading-snug text-ink-2">Cost of the reading</p>
          <p className="figure mt-3 text-[48px] text-ink">${READING.costUsd.toFixed(2)}</p>
          <p className="mt-3 text-[13px] leading-snug text-ink-2">
            <Marked
              text={`to read all ${key(`${whole(READING.posts)} comments`)} once: ${whole(counts.jobPosts)} job posts and ${whole(READING.posts - counts.jobPosts)} that are not. Nothing is paid by the month: the pages are files, and the database is on a free plan.`}
            />
          </p>
        </Sheet>
      </div>

      {/* 3. The stack, in the order of the scene's steps. */}
      <Sheet className="mt-4">
        <CardHead title="The stack" line="Each tool, under the step it works in." />
        <ol className="mt-3 divide-y divide-line">
          {[...SCENE_STEPS.map((name, position) => ({ name, mark: String(position + 1), tools: TOOLS[name] })), { name: "All along", mark: "", tools: ALL_ALONG }].map((row) => (
            <li key={row.name} className="grid gap-x-8 gap-y-3 py-4 last:pb-0 md:grid-cols-[9.5rem_minmax(0,1fr)]">
              <p className="flex items-center gap-2.5 self-start text-[15px] font-medium text-ink">
                <Node>{row.mark}</Node>
                {row.name}
              </p>
              <dl className="grid gap-x-8 gap-y-3 text-[13px] leading-snug sm:grid-cols-2 lg:grid-cols-3">
                {row.tools.map((tool) => (
                  <div key={tool.name}>
                    <dt className="font-medium text-ink">{tool.name}</dt>
                    <dd className="mt-0.5 text-ink-2">
                      {tool.does}
                      {tool.link && (
                        <>
                          {" "}
                          <a href={tool.link.href} rel="noreferrer" className={`whitespace-nowrap ${LINK}`}>
                            {tool.link.label} <span aria-hidden>→</span>
                          </a>
                        </>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      </Sheet>

      {/* 4. The limits: what a reader should know before quoting a number. */}
      <Sheet className="mt-4">
        <CardHead title="Limits of this data" line="What these numbers can say, and what they cannot." />
        <dl className="mt-5 grid gap-x-8 gap-y-5 text-[13px] leading-snug sm:grid-cols-2 lg:grid-cols-4">
          {limitsOf(counts).map(([limit, meaning]) => (
            <div key={limit}>
              <dt className="font-medium text-ink">{limit}</dt>
              <dd className="mt-0.5 text-ink-2">{meaning}</dd>
            </div>
          ))}
        </dl>
      </Sheet>
    </>
  );
}
