/**
 * The footer of every page: one dark block that closes the page the way the
 * dark menu opens it. The user's design of 2026-12-07.
 *
 * Left: what the site is, and how fresh its data is. Right, three short
 * lists: the pages, the proof in the repository, and who built it. Under
 * them the name of the site, very large and cut off by the edge of the block.
 * That last part is decoration: a screen reader skips it, and a phone has no
 * room for it.
 *
 * Every number here is counted from the saved files or comes from the check
 * (lib/dashboard/built.ts). None is typed. "0 live DB queries" is not a
 * count: it is how the site is made. Every page is a file, built once.
 *
 * No link carries an arrow, also the ones that leave the site: the user's
 * call. Their list is headed "Open data" and each names what it opens.
 *
 * This file reads the saved metric files, so it runs on the server only.
 */
import Link from "next/link";
import { AUTHOR, REPOSITORY, SITE_PAGES } from "@/components/site/pages";
import { builtCounts, CHECK, PROOF, whole, type BuiltCounts } from "@/lib/dashboard/built";
import { monthLabel } from "@/lib/dashboard/filters";
import { metricIndex } from "@/lib/metrics/files";
import { Logo } from "./logo";

const LABEL = "text-[13px] leading-none text-ink-2";
const LIST = "mt-4 flex flex-col gap-4 text-base leading-none text-ink";
/** The line under a link is there all along, in no colour, so nothing moves when the pointer comes. */
const LINK = "underline decoration-transparent decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-accent";

// Counted once for the whole build: the footer is on every page, and the numbers are the same on each.
let counted: BuiltCounts | undefined;

export function Footer({ dashboardHref }: { dashboardHref: string }) {
  counted ??= builtCounts();
  const months = metricIndex.months;
  const readUpTo = new Date(metricIndex.posts_ingested_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const facts = [`Data up to ${readUpTo}`, `${whole(counted.jobPosts)} job posts`, "0 live DB queries"];
  const proof = [
    { label: "Source on GitHub", href: REPOSITORY },
    { label: `${counted.queries} SQL queries`, href: `${REPOSITORY}/tree/main/${PROOF.queries}` },
    { label: `${CHECK.labelled} hand labels`, href: `${REPOSITORY}/blob/main/${PROOF.labels}` },
  ];

  return (
    // A little wider than the page above it, so it reads as the end of the page and not as one more card.
    <footer className="mx-auto w-full max-w-[1264px] px-2 pb-2 sm:px-3 sm:pb-3">
      <div className="night @container relative overflow-hidden rounded-sheet">
        <div className="grid gap-x-12 gap-y-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:p-12">
          <div className="max-w-[33rem]">
            <Link href="/" className="inline-flex items-center gap-3 font-display text-[26px] leading-none font-semibold tracking-title text-ink">
              <Logo className="size-10" />
              Who is hiring?
            </Link>
            <p className="mt-6 text-base leading-relaxed text-ink-2">
              Every monthly Hacker News hiring thread from {monthLabel(months[0].month)} to {monthLabel(months[months.length - 1].month)}, read post by post by a language model and checked against {CHECK.labelled} hand-labelled posts. Not affiliated with
              Hacker News or Y Combinator.
            </p>
            {/* The dot stands still: the data is a file, not a feed. */}
            <ul className="num mt-5 inline-flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-[14px] bg-well px-3.5 py-2 font-mono text-xs leading-none text-ink-2 sm:rounded-full">
              {facts.map((fact, position) => (
                // The dot between two facts belongs to the one before it, so a line never starts with a dot when the facts wrap on a phone.
                <li key={fact} className="inline-flex items-center gap-2 whitespace-nowrap">
                  {position === 0 && <span aria-hidden className="size-1.5 rounded-full bg-accent" />}
                  {fact}
                  {position < facts.length - 1 && <span aria-hidden>·</span>}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-9 sm:grid-cols-[auto_auto_auto] sm:gap-x-16">
            <nav aria-label="Pages">
              <p className={LABEL}>Explore</p>
              <ul className={LIST}>
                {SITE_PAGES.flatMap((page) =>
                  page.href
                    ? [
                        <li key={page.id}>
                          <Link href={page.id === "dashboard" ? dashboardHref : page.href} className={LINK}>
                            {page.label}
                          </Link>
                        </li>,
                      ]
                    : [],
                )}
              </ul>
            </nav>
            <div>
              <p className={LABEL}>Open data</p>
              <ul className={LIST}>
                {proof.map((item) => (
                  <li key={item.label}>
                    <a href={item.href} rel="noreferrer" className={`num ${LINK}`}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className={LABEL}>Maker</p>
              {/* No rel="noreferrer" here: it is the author's own site, and it may see that a visitor came from this one. Black on the orange, as on every orange button of the site: white on it is under 3:1. */}
              <a href={AUTHOR.href} className="press mt-4 inline-flex rounded-full bg-accent px-4 py-2.5 text-base leading-none font-medium text-black">
                {AUTHOR.lead} {AUTHOR.name}
              </a>
            </div>
          </div>
        </div>

        {/* The name of the site as wide as the block. Its size is in hundredths of the block's width, so it fits at every width. The line is 1em tall and the letters stand 0.862em down it; the margin puts that line a hair under the lower edge of the block, which cuts the tail of the "g" and nothing else. */}
        <p aria-hidden className="pointer-events-none -mb-[0.173em] hidden text-center font-display text-[length:16cqw] leading-none font-semibold tracking-title whitespace-nowrap text-well select-none md:block">
          Who is hiring<span className="text-transparent [-webkit-text-stroke:0.012em_var(--accent)]">?</span>
        </p>
      </div>
    </footer>
  );
}
