"use client";

/**
 * The skill gap page, from the user's design ("Install a skill. Preview the
 * diff."). The headline was later put in plain words, the user's pick: what a
 * visitor gets (more jobs they match), not the joke about packages.
 *
 * Left, the stack as a manifest file (stack.json): a preset for each kind of
 * role, one technology per line, a box to add another, and the two filters.
 * Right, the match as it is, and the three installs worth making, each with
 * its own Apply button.
 *
 * Nothing is previewed until the visitor asks. At rest the black card shows
 * the real match and no row is marked. A row is previewed while the pointer
 * or the keyboard is on it, or after a tap; then the card adds the orange
 * line of the diff. (An earlier version previewed the first row by itself:
 * the large number was then a "what if", and an empty stack still showed one.)
 *
 * Two rules keep every button true to its row:
 *   - a row is that technology added alone;
 *   - "all 3" is the three counted together. That is not the sum of the rows:
 *     one role can be won by two of them (less), another needs two at once (more).
 * The three are the steps of the path (lib/dashboard/skills.ts, path()): the
 * best one to add, then the best after it. Together they win more roles than
 * the three that are best alone.
 *
 * The two sides are always the same height. The right side sets it, and the
 * file takes it: a long stack scrolls inside the file, and the card does not grow.
 *
 * The file look is decoration. The braces and the line numbers say nothing,
 * so a screen reader skips them and hears a list of technologies.
 */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { formatValue } from "@/components/charts/format";
import { PageHead } from "@/components/tally/page-head";
import { Chip, Pill } from "@/components/tally/pill";
import { Select } from "@/components/tally/select";
import { Empty, Night, Sheet } from "@/components/tally/surface";
import { pointsBetween } from "@/lib/dashboard/figures";
import { SKILL_HEADLINE, type Preview } from "@/lib/dashboard/skills";
import { count, LABEL, more, percent, things } from "./skill-format";
import { basisOf, MatchBar, MatchKey, slug, stepsOf, usePreviews } from "./skill-preview";
import { NO_FILTER, type SkillProps, type SkillState } from "./skill-state";
import { TechSearch } from "./tech-search";

interface PartProps {
  props: SkillProps;
  state: SkillState;
}

/** A row of the list of installs: its place, or all of them together. */
type Row = number | "all";

const TEXT_BUTTON = "press -my-2 cursor-pointer rounded-full px-2 py-2 text-[13px] leading-none text-ink-2 transition-colors duration-150 hover:text-ink";
const same = (one: string[], other: string[]) => one.length === other.length && one.every((name) => other.includes(name));
/** A change in the match as it is printed beside a row: "+6.1 pts". */
const points = (value: number | null) => (value === null ? "" : `${value < 0 ? "-" : "+"}${Math.abs(value).toFixed(1)} pts`);

export function SkillManifest({ props, state }: PartProps) {
  const offers = stepsOf(state.report);
  /**
   * The row being previewed. None at first, so the page opens on the real
   * match. A pick belongs to the list it was made in: after an install, a
   * preset or a filter the rows are other rows, and nothing is picked again.
   */
  const listed = offers.join("\n");
  const [picked, setPicked] = useState<{ row: Row; listed: string } | null>(null);
  const at: Row | null = picked && picked.listed === listed ? picked.row : null;
  const pick = (row: Row | null) => setPicked(row === null ? null : { row, listed });
  // One preview for each row, then one for all of them together.
  const previews = usePreviews(props, state, [...offers.map((skill) => [skill]), offers]);
  const together = offers.length > 1 ? (previews[offers.length] ?? null) : null;
  const shown = at === null ? null : at === "all" ? together : (previews[at] ?? null);

  return (
    <>
      {/* The same headline as every other page: on the left, the filters that are on above it. */}
      <PageHead
        title={SKILL_HEADLINE}
        line={`Add the skills you know, then see which new skill opens the most ${props.years.now} roles.`}
        kicker={state.words || undefined}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Manifest props={props} state={state} />
        <div className="flex min-w-0 flex-col gap-4">
          <Diff props={props} state={state} preview={shown} room={previews[0] ?? null} all={at === "all"} />
          <Installs state={state} offers={offers} previews={previews} together={together} at={at} onPick={pick} />
        </div>
      </div>
    </>
  );
}

/** One line of the file: its number, then what the line holds. */
function Line({ number, indent = 0, hidden = false, children }: { number: number; indent?: 0 | 1 | 2; hidden?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center gap-3" aria-hidden={hidden || undefined}>
      <span className="num w-5 shrink-0 text-right text-xs text-ink-3 select-none" aria-hidden>
        {number}
      </span>
      <div className={`min-w-0 flex-1 ${indent === 2 ? "pl-6 sm:pl-8" : indent === 1 ? "pl-3 sm:pl-4" : ""}`}>{children}</div>
    </div>
  );
}

function Manifest({ props, state }: PartProps) {
  const { starts, nameCount, roleOptions, scopeOptions } = props;
  const { stack, view, change, toggle } = state;
  /** The line of the first technology: after the two lines that open the file. */
  const first = 3;

  // A technology just added is the last line of the list: bring it into view.
  const list = useRef<HTMLUListElement>(null);
  const size = useRef(stack.length);
  useEffect(() => {
    if (stack.length > size.current) list.current?.scrollTo({ top: list.current.scrollHeight });
    size.current = stack.length;
  }, [stack.length]);

  return (
    // On a wide screen this cell holds nothing in the flow, so the row is as tall as the two cards beside it, and the card fills the cell. The file can then never make the left side taller than the right.
    <div className="relative min-w-0 lg:min-h-[39rem]">
      <Sheet className="flex flex-col gap-5 lg:absolute lg:inset-0">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line pb-4">
          <h2 className="inline-flex items-center gap-2 font-mono text-[13px] leading-none font-medium text-ink">
            <svg viewBox="0 0 16 16" className="size-4 text-ink-2" aria-hidden>
              <path d="M4 1.75h5.25L12.5 5v9.25h-8.5zM9 2v3.25h3.25" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            </svg>
            stack.json
          </h2>
          <div className="flex items-center gap-2">
            <p className={LABEL}>
              {view.own ? "Your stack" : "An example stack"}
              {stack.length > 0 && <span className="num"> ({stack.length})</span>}
            </p>
            {stack.length > 0 && (
              <button type="button" onClick={() => change([])} className={TEXT_BUTTON}>
                Clear stack
              </button>
            )}
          </div>
        </div>

        {starts.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className={LABEL}>Role preset</p>
            <ul className="flex flex-wrap gap-1.5">
              {starts.map((start) => (
                <li key={start.label}>
                  <Pill label={start.label} on={same(stack, start.stack)} title={start.stack.join(", ")} onClick={() => change(start.stack)} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* The file. Its first and last lines stay put. The technologies between them scroll once they are more than the card has room for. */}
        <div className="flex min-h-0 flex-1 flex-col rounded-well bg-well px-2 py-2.5 font-mono text-[13px] leading-none text-ink sm:px-3">
          <Line number={1} hidden>
            {"{"}
          </Line>
          <Line number={2} indent={1} hidden>
            <span className="text-ink-2">&quot;stack&quot;</span>: [
          </Line>
          <ul ref={list} aria-label="Technologies in the stack" className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] max-lg:max-h-60">
            {stack.map((skill, position) => (
              <li key={skill}>
                <Line number={first + position} indent={2}>
                  <span className="inline-flex items-center gap-1">
                    <Chip label={skill} onRemove={() => toggle(skill)} />
                    {position < stack.length - 1 && (
                      <span className="text-ink-2" aria-hidden>
                        ,
                      </span>
                    )}
                  </span>
                </Line>
              </li>
            ))}
          </ul>
          <div className="py-1">
            <Line number={first + stack.length} indent={2}>
              <TechSearch names={state.names} nameCount={nameCount} stack={stack} wins={state.wins} failed={state.failed} onAdd={(skill) => change([...stack, skill])} placeholder={`add from ${count(nameCount)} skills…`} />
            </Line>
          </div>
          <Line number={first + stack.length + 1} indent={1} hidden>
            ]
          </Line>
          <Line number={first + stack.length + 2} hidden>
            {"}"}
          </Line>
        </div>

        {/* The label has a line of its own, so the two menus always start at the same edge, on one line or on two. */}
        <div className="flex flex-col gap-2.5">
          <div className="flex min-h-[13px] items-center justify-between gap-2">
            <p className={LABEL}>Count against</p>
            {state.filtered && (
              <button type="button" onClick={() => state.pick(NO_FILTER)} className={TEXT_BUTTON}>
                Clear filters
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Select label="Role" value={state.filters.role_family} options={roleOptions} onChange={(value) => state.pick({ role_family: value })} className={state.filters.role_family === "all" ? "" : "!border-ink"} />
            <Select label="Work mode" value={state.filters.scope} options={scopeOptions} onChange={(value) => state.pick({ scope: value })} className={state.filters.scope === "all" ? "" : "!border-ink"} />
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/**
 * Draws `show` in the room of whichever is taller, `show` or `hide`. The
 * card then keeps its height when a preview comes and goes, so the rows under
 * the pointer (or a finger) do not move.
 */
function Hold({ show, hide, className = "" }: { show: ReactNode; hide: ReactNode; className?: string }) {
  return (
    <div className={`grid ${className}`}>
      <div className="invisible [grid-area:1/1]" aria-hidden>
        {hide}
      </div>
      <div className="[grid-area:1/1]">{show}</div>
    </div>
  );
}

/**
 * One line of the card: the match as it is, or (+) what it would be after the
 * install. The match as it is stays white in both cases: it is the real
 * number. It gets its minus sign only when there is a line to compare it with.
 */
function DiffLine({ sign, share, detail }: { sign: "" | "-" | "+"; share: number; detail: string }) {
  const after = sign === "+";
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2.5 gap-y-1 ${after ? "text-accent" : "text-ink-2"}`}>
      <span className="w-2.5" aria-hidden>
        {sign}
      </span>
      <span className="sr-only">{after ? "After the install," : "Now,"}</span>
      <span>match:</span>
      <span className={`num text-[24px] leading-none font-medium ${after ? "" : "text-ink"}`}>
        <span key={percent(share)} className="tick">
          {percent(share)}
        </span>
      </span>
      <span className="num text-[13px]">({detail})</span>
    </p>
  );
}

/** A line of words where the orange line of the diff would be. The last span is as tall as that line's number, so the words sit on its baseline. */
function NoteLine({ sign = "", strong = false, hidden = false, children }: { sign?: "" | "+"; strong?: boolean; hidden?: boolean; children: ReactNode }) {
  return (
    <p className={`flex items-baseline gap-x-2.5 ${strong ? "text-ink" : "text-ink-2"}`} aria-hidden={hidden || undefined}>
      <span className="w-2.5 shrink-0" aria-hidden>
        {sign}
      </span>
      <span className="min-w-0">{children}</span>
      <span className="invisible w-0 min-w-0 text-[24px] leading-none" aria-hidden>
        0
      </span>
    </p>
  );
}

interface DiffProps extends PartProps {
  /** The install being previewed. Null: none, and the card shows the match as it is. */
  preview: Preview | null;
  /** The preview of the first row. It is not drawn: it keeps the room a preview will need. */
  room: Preview | null;
  all: boolean;
}

function Diff({ props, state, preview, room, all }: DiffProps) {
  const { report, view, waiting, words } = state;
  const now = report.enough ? report.match.now : null;
  const empty = view.stack.length === 0;
  const basis = `${basisOf(report, props.years.now, words)}.`;

  const after = (install: Preview) => <DiffLine sign="+" share={install.share} detail={`${things(install.matched, "role", "roles")} · ${more(install.gained)} unlocked`} />;
  // Where the orange line will be: what to do with an empty stack, or how to ask for a preview.
  const note = empty ? (
    <NoteLine strong>Your stack is empty. Pick a role preset or add a skill.</NoteLine>
  ) : room ? (
    <NoteLine sign="+" hidden>
      <span className="[@media(hover:none)]:hidden">point at</span>
      <span className="hidden [@media(hover:none)]:inline">tap</span> an install to preview it
    </NoteLine>
  ) : null;

  const SMALL = "text-[13px] leading-snug text-ink-2";
  const FIGURE = "num text-[17px] font-medium text-ink";
  const payNow = (
    <p className={SMALL}>
      {report.pay.now !== null && (
        <>
          <span className={FIGURE}>{formatValue(report.pay.now, "usd")}</span> median pay of the matches.{" "}
        </>
      )}
      {!room && !empty && "No single technology wins another role here. "}
      {basis}
    </p>
  );
  const payAfter = (install: Preview) => (
    <p className={SMALL}>
      {install.pay !== null && (
        <>
          <span className={FIGURE}>{formatValue(install.pay, "usd")}</span> median pay of the matches after the install
          {report.pay.now !== null && `, ${formatValue(report.pay.now, "usd")} now`}.{" "}
        </>
      )}
      {basis}
    </p>
  );

  return (
    <Night aria-busy={waiting} aria-labelledby="skill-diff-title">
      <div className={`transition-opacity duration-150 ${waiting ? "opacity-50" : ""}`}>
        <h2 id="skill-diff-title" className="font-mono text-xs leading-normal text-ink-2">
          {preview ? (
            <>
              Live diff <span aria-hidden>·</span> previewing <span className="text-ink">+ {all ? `all ${preview.add.length}` : preview.add.map(slug).join(" + ")}</span>
            </>
          ) : view.own ? (
            "Your match"
          ) : (
            "Match of the example stack"
          )}
        </h2>

        {now === null ? (
          <p className="mt-4 text-[15px] leading-snug text-ink">
            Too few roles here to count a match. <span className="text-ink-2">Try a wider role or work mode.</span>
          </p>
        ) : (
          <>
            <div className="mt-4 flex flex-col gap-2.5 font-mono text-[13px]">
              <DiffLine sign={preview ? "-" : ""} share={now} detail={`${things(report.matched, "role", "roles")} · ${things(report.companies.matched, "company", "companies")}`} />
              {preview ? <Hold show={after(preview)} hide={note} /> : note && <Hold show={note} hide={room && after(room)} />}
            </div>
            <MatchBar now={now} after={preview?.share ?? now} className="mt-5" />
            <MatchKey unlocked="Unlocked by an install" className="mt-3" />
            {preview ? <Hold className="mt-4" show={payAfter(preview)} hide={payNow} /> : <Hold className="mt-4" show={payNow} hide={room && payAfter(room)} />}
          </>
        )}
      </div>
    </Night>
  );
}

interface InstallsProps {
  state: SkillState;
  offers: string[];
  /** One preview for each offer, in the same order. */
  previews: (Preview | null)[];
  together: Preview | null;
  /** The row being previewed, if any. */
  at: Row | null;
  onPick: (row: Row | null) => void;
}

const ROW = "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-well border py-2 pr-2 pl-3.5 transition-colors duration-150";
const COMMAND = "min-w-0 flex-1 basis-40 cursor-pointer py-1.5 text-left font-mono text-[13px] leading-snug text-ink";

function Installs({ state, offers, previews, together, at, onPick }: InstallsProps) {
  const { report, view, waiting, toggle, addAll } = state;
  const now = report.enough ? report.match.now : null;

  /**
   * How a row asks for its preview, and gives it back.
   *   - A mouse: while it is on the row. It ends when the mouse leaves the list (not the row: the gap between two rows would flash the card).
   *   - The keyboard: while the focus is in the row. It ends when the focus leaves the list.
   *   - A finger: a tap shows it, a tap on the same row takes it away. A finger has no "leaving".
   * So a tap has to know whether its row was already shown before the finger came down: a tap can also move the focus, which would show it first.
   */
  const tappedOn = useRef(false);
  const ask = (row: Row) => ({
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === "mouse") onPick(row);
    },
    onFocus: () => onPick(row),
  });
  const press = (row: Row) => ({
    onPointerDown: (event: PointerEvent) => {
      tappedOn.current = event.pointerType !== "mouse" && at === row;
    },
    onClick: () => {
      onPick(tappedOn.current ? null : row);
      tappedOn.current = false;
    },
  });

  return (
    // It takes the room the diff leaves, so the two cards on this side end where the file ends.
    <Sheet className="flex flex-1 flex-col" aria-labelledby="skill-installs-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="skill-installs-title" className="font-display text-[19px] leading-tight font-head tracking-title text-ink">
          {view.stack.length === 0 ? "Start with one of these" : "Recommended installs"}
        </h2>
        {offers.length > 0 && <p className={LABEL}>A row is that skill added alone</p>}
      </div>

      <div className={`mt-4 transition-opacity duration-150 ${waiting ? "opacity-50" : ""}`}>
        {offers.length === 0 ? (
          <Empty>{report.enough ? "No single technology wins another role here." : "Too few roles here to say what to install. Try a wider role or work mode."}</Empty>
        ) : (
          <ul
            className="flex flex-col gap-2"
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") onPick(null);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onPick(null);
            }}
          >
            {offers.map((skill, position) => {
              const preview = previews[position] ?? null;
              const on = at === position;
              return (
                <li key={skill} className={`${ROW} ${on ? "border-accent" : "border-line"}`} {...ask(position)}>
                  <button type="button" aria-pressed={on} aria-label={`Preview ${skill}`} {...press(position)} className={COMMAND}>
                    <span className="text-ink-2">$ add</span> <span className="font-medium">{slug(skill)}</span>
                  </button>
                  {preview && (
                    <span className="num text-[13px] whitespace-nowrap text-ink-2">
                      <span className="font-medium text-ink">{more(preview.gained)}</span> {preview.gained === 1 ? "role" : "roles"} · {points(pointsBetween(preview.share, now))}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Apply: add ${skill} to the stack`}
                    onClick={() => toggle(skill)}
                    className="press cursor-pointer rounded-full bg-ink px-4 py-2 text-[13px] leading-none font-medium text-sheet"
                  >
                    Apply
                  </button>
                </li>
              );
            })}

            {together && (
              <li className={`${ROW} bg-well ${at === "all" ? "border-accent" : "border-transparent"}`} {...ask("all")}>
                <button type="button" aria-pressed={at === "all"} aria-label={`Preview all ${offers.length} together`} {...press("all")} className={COMMAND}>
                  <span className="text-ink-2">$ add</span> <span className="font-medium">all-{offers.length}</span> <span className="text-ink-2">→</span>{" "}
                  <span className="num">
                    {percent(together.share)} match ({more(together.gained)} roles)
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Run all: add ${offers.join(", ")} to the stack`}
                  onClick={() => addAll(offers)}
                  className="press cursor-pointer rounded-full bg-accent px-4 py-2 text-[13px] leading-none font-medium text-black"
                >
                  Run all
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
      {together && <p className="mt-auto pt-3 text-xs leading-snug text-ink-2">All {offers.length} are counted together, so the total is not the sum of the rows: a role can be unlocked by two of them, or need two at once.</p>}
    </Sheet>
  );
}
