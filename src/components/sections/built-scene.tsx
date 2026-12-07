"use client";

/**
 * The picture of the build as an isometric scene that plays: one real post is
 * followed from a comment on Hacker News to a bar in a chart.
 *
 * Three parts, top to bottom:
 *
 *   1. The scene      six blocks on a floor (Hacker News, the scripts, Neon,
 *                     Claude, the saved files, the site) and the roads
 *                     between them. In each step something travels a road.
 *   2. The steps      a button a step. The button that plays or pauses them
 *                     is in the top right corner of the card (the user's
 *                     place for it).
 *   3. The close-up   the post itself on the left, and what the step makes of
 *                     it on the right.
 *
 * It plays once, when it is first on screen, and then stops. From there the
 * buttons replay it or jump to a step. With "reduce motion" on it does not
 * start by itself and nothing travels: a press shows each step as a still.
 *
 * The motion is CSS (the .iso-* rules in tally.css). This file only says which
 * step is on, and sets when each thing starts. The geometry is in iso.ts, the
 * post and what the model returned for it in lib/dashboard/built-example.ts.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { NeonMark } from "@/components/site/neon-mark";
import { Marked } from "@/components/tally/marked";
import { wait } from "@/components/tally/motion";
import { CardHead, Sheet } from "@/components/tally/surface";
import { FIELDS, FOLLOWED, POST, SCENE_STEPS, type ExampleCounts, type FieldId } from "@/lib/dashboard/built-example";
import { key } from "@/lib/dashboard/emphasis";
import { at, box, diamond, disc, offset, onLeft, onRight, onTop, UNIT, VIEW, type Faces, type Point } from "./iso";

/* ---------------------------------------------------------------- the floor */

type Place = "hn" | "code" | "neon" | "claude" | "files" | "page";

interface Station {
  /** Where it stands on the grid. */
  x: number;
  y: number;
  /** Half the width of the ground it stands on. */
  half: number;
  /** How high it is. Its sign floats above that. */
  top: number;
  name: string;
  sub: string;
  /** The name is written over the sign, not under the block: there is another block right below this one. */
  above?: boolean;
}

/** Blocks stand 3.6 grid steps apart, in a zigzag, so the picture is wide and not tall. */
const GAP = 3.6;
const STATIONS: Record<Place, Station> = {
  hn: { x: 0, y: 0, half: 0.78, top: 0.68, name: "Hacker News", sub: "the monthly thread" },
  code: { x: GAP, y: 0, half: 0.62, top: 0.95, name: "Scripts", sub: "TypeScript" },
  neon: { x: GAP, y: -GAP, half: 0.74, top: 1.04, name: "Neon", sub: "Postgres" },
  claude: { x: 2 * GAP, y: -GAP, half: 0.7, top: 1.15, name: "Claude", sub: "Opus 5.5" },
  files: { x: GAP, y: -2 * GAP, half: 0.66, top: 0.6, name: "Saved files", sub: "one per query", above: true },
  page: { x: 2 * GAP, y: -2 * GAP, half: 0.8, top: 1.36, name: "The site", sub: "static pages" },
};
const PLACES = Object.keys(STATIONS) as Place[];

const ROADS: [Place, Place][] = [
  ["hn", "code"],
  ["code", "neon"],
  ["neon", "claude"],
  ["neon", "files"],
  ["files", "page"],
];

/* ---------------------------------------------------------------- the play */

/** What travels a road: a request, a post (the one followed, or another), the fields read from it, or a number counted from them. */
type Kind = "ask" | "post" | "other" | "fields" | "count";

interface Leg {
  from: Place;
  to: Place;
  kind: Kind;
  /** When it sets off, in milliseconds after the step starts. */
  d: number;
  /** How long it travels. */
  t?: number;
  /** The one thing of the step to show when nothing may move. */
  main?: boolean;
}

interface Step {
  /** How long the step is on before the next one starts. */
  ms: number;
  /** The two blocks at work. */
  on: [Place, Place];
  legs: Leg[];
  /** One line under the name of the step, in the close-up. */
  line: string;
}

const TRAVEL = 900;
/** In "Read" and "Check" the fields arrive one by one, after the post has reached the reader. */
const FIRST_FIELD = 1300;
const FIELD_GAP = 280;

/** One entry a step, in the order of SCENE_STEPS. */
const PLAY: Step[] = [
  {
    ms: 3600,
    on: ["code", "hn"],
    line: "A script asks the Hacker News Search API for the thread.",
    legs: [
      { from: "code", to: "hn", kind: "ask", d: 250, t: 800 },
      { from: "hn", to: "code", kind: "other", d: 1250 },
      { from: "hn", to: "code", kind: "post", d: 1500, main: true },
      { from: "hn", to: "code", kind: "other", d: 1750 },
    ],
  },
  {
    ms: 3200,
    on: ["code", "neon"],
    line: "Every comment is saved in Neon, as it was written.",
    legs: [
      { from: "code", to: "neon", kind: "other", d: 250 },
      { from: "code", to: "neon", kind: "post", d: 500, main: true },
      { from: "code", to: "neon", kind: "other", d: 750 },
    ],
  },
  {
    ms: 5800,
    on: ["neon", "claude"],
    line: "Claude Opus 5.5 turns the text into fields.",
    legs: [
      { from: "neon", to: "claude", kind: "post", d: 250, main: true },
      { from: "claude", to: "neon", kind: "fields", d: 3900 },
    ],
  },
  {
    ms: 4400,
    on: ["neon", "code"],
    line: "Hand labels say whether the reader got it right.",
    legs: [{ from: "neon", to: "code", kind: "fields", d: 250, main: true }],
  },
  {
    ms: 3800,
    on: ["code", "neon"],
    line: "Rules in code make names and pay comparable.",
    legs: [{ from: "code", to: "neon", kind: "fields", d: 250, main: true }],
  },
  {
    ms: 3600,
    on: ["neon", "files"],
    line: "SQL counts the cleaned rows. Each result is saved as a file.",
    legs: [{ from: "neon", to: "files", kind: "count", d: 250, main: true }],
  },
  {
    ms: 4000,
    on: ["files", "page"],
    line: "The pages are built once from those files.",
    legs: [{ from: "files", to: "page", kind: "count", d: 250, main: true }],
  },
];

const READ = SCENE_STEPS.indexOf("Read");
const CHECK = SCENE_STEPS.indexOf("Check");
const COUNT = SCENE_STEPS.indexOf("Count");
const SHOW = SCENE_STEPS.indexOf("Show");

/** A block nearer to the viewer hides what is behind it. The larger x + y, the nearer. */
const depth = (place: Place) => STATIONS[place].x + STATIONS[place].y;

/**
 * Where a leg starts and ends on the picture. At the nearer of its two blocks
 * it starts or ends just behind the middle, so the block hides it and it
 * seems to go in or come out. At the farther block it stops in front of it.
 * `rest` is the middle of the open road between the two: where the thing
 * waits when nothing may move.
 */
function ends(leg: Leg): { from: Point; to: Point; rest: Point } {
  const [a, b] = [STATIONS[leg.from], STATIONS[leg.to]];
  const [dx, dy] = [Math.sign(b.x - a.x), Math.sign(b.y - a.y)];
  const reach = (station: Station, near: boolean) => (near ? station.half * 0.3 : station.half + 0.22);
  const [out, back] = [reach(a, depth(leg.from) > depth(leg.to)), reach(b, depth(leg.to) > depth(leg.from))];
  const lift = 0.2;
  const [open, shut] = [a.half + 0.22, b.half + 0.22];
  return {
    from: at(a.x + dx * out, a.y + dy * out, lift),
    to: at(b.x - dx * back, b.y - dy * back, lift),
    rest: at((a.x + dx * open + b.x - dx * shut) / 2, (a.y + dy * open + b.y - dy * shut) / 2, lift),
  };
}

/** A leg on a road that touches the saved files is drawn before the blocks in the middle row, the rest after them. */
const isBack = (leg: Leg) => leg.from === "files" || leg.to === "files";

/** The point the camera looks at in a step, on a narrow screen: between the two blocks at work, a little above the floor. */
function focus(step: number): Point {
  const [a, b] = PLAY[step].on.map((place) => at(STATIONS[place].x, STATIONS[place].y));
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 38];
}

/* ---------------------------------------------------------------- drawing */

/** The three faces of a box. `lit` marks the top as the part that gets an orange edge while its block is at work. */
function Block({ faces, lit = false }: { faces: Faces; lit?: boolean }) {
  return (
    <>
      <polygon className="iso-left" points={faces.left} />
      <polygon className="iso-right" points={faces.right} />
      <polygon className={`iso-top${lit ? " iso-lit" : ""}`} points={faces.top} />
    </>
  );
}

/** What travels a road, drawn around its own zero point. A leg moves it. */
function Token({ kind }: { kind: Kind }) {
  if (kind === "ask") return <circle r="5" className="fill-sheet stroke-ink [stroke-width:1.8]" />;
  if (kind === "count")
    return (
      <g className="iso-post">
        <Block faces={box(-0.14, -0.14, 0.14, 0.14, 0, 0.28, offset)} />
      </g>
    );
  if (kind === "fields")
    return (
      <g className="iso-post">
        {[0, 0.1, 0.2].map((z) => (
          <Block key={z} faces={box(-0.21, -0.21, 0.21, 0.21, z, z + 0.055, offset)} />
        ))}
      </g>
    );
  return (
    <g className={kind === "post" ? "iso-post" : undefined}>
      <Block faces={box(-0.23, -0.23, 0.23, 0.23, 0, 0.07, offset)} />
    </g>
  );
}

const INK_LINE = "fill-none stroke-ink-3/70 [stroke-linecap:round] [stroke-width:3.2]";
const EDGE_LINE = "fill-none [stroke:var(--face-edge)] [stroke-linecap:round] [stroke-width:2]";

/** Hacker News: a pile of comments on a low table. The top one has lines of text on it. */
function Thread() {
  const { x, y } = STATIONS.hn;
  const cards = [
    [0.05, -0.04],
    [-0.05, 0.05],
    [0.04, 0.03],
    [0, 0],
  ];
  return (
    <>
      <Block faces={box(x - 0.78, y - 0.78, x + 0.78, y + 0.78, 0, 0.12)} />
      {cards.map(([dx, dy], level) => (
        <Block key={level} lit={level === cards.length - 1} faces={box(x - 0.56 + dx, y - 0.42 + dy, x + 0.56 + dx, y + 0.42 + dy, 0.14 + level * 0.15, 0.23 + level * 0.15)} />
      ))}
      <g transform={onTop(x - 0.56, y - 0.42, 0.68)}>
        <path className={INK_LINE} d="M9 13H56M9 25H42M9 37H50" />
      </g>
    </>
  );
}

/** The scripts: a box with a terminal on its side. */
function Scripts() {
  const { x, y, half, top } = STATIONS.code;
  return (
    <>
      <Block lit faces={box(x - half, y - half, x + half, y + half, 0, top)} />
      <g transform={onLeft(x - half, y + half, top)}>
        <rect x="9" y="9" width="56" height="39" rx="5" className="fill-night" />
        <path className="fill-none stroke-on-night [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.8]" d="M18 21l8.5 7.5-8.5 7.5M32 37.5h13" />
      </g>
      <g transform={onRight(x + half, y + half, top)}>
        <path className={EDGE_LINE} d="M50 12H64M50 19H64" />
      </g>
    </>
  );
}

/** The database: three dark discs, one on the other. */
function Database() {
  const { x, y, half } = STATIONS.neon;
  return (
    <>
      {[0, 0.37, 0.74].map((z, level) => {
        const shape = disc(x, y, half, z, z + 0.3);
        return (
          <g key={z}>
            <path className="iso-disc-side" d={shape.side} />
            <ellipse className={`iso-disc-top${level === 2 ? " iso-lit" : ""}`} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} />
            {/* Two small lamps on the front of each disc. */}
            <circle cx={shape.cx - shape.rx * 0.62} cy={shape.cy + shape.ry * 0.78 + 9} r="1.8" className="fill-on-night-2" />
            <circle cx={shape.cx - shape.rx * 0.46} cy={shape.cy + shape.ry * 0.89 + 9} r="1.8" className="fill-on-night-2" />
          </g>
        );
      })}
    </>
  );
}

/** The reader: a tall box with a page of text on its side. While it reads, a bar goes down the lines. */
function Reader({ reading, run }: { reading: boolean; run: number }) {
  const { x, y, half, top } = STATIONS.claude;
  return (
    <>
      <Block lit faces={box(x - half, y - half, x + half, y + half, 0, top)} />
      <g transform={onLeft(x - half, y + half, top)}>
        <rect x="10" y="10" width="64" height="47" rx="5" className="fill-sheet [stroke:var(--face-edge)]" />
        <path className={INK_LINE} d="M18 21H64M18 30H50M18 39H66M18 48H44" />
        {reading && <rect key={run} x="13" y="15" width="58" height="12" rx="3.5" className="iso-scan fill-accent/40" style={{ ...wait(TRAVEL + 300), "--h": "27px" } as CSSProperties} />}
      </g>
      <g transform={onRight(x + half, y + half, top)}>
        <path className={EDGE_LINE} d="M54 14H72M54 21H72M54 28H72" />
      </g>
    </>
  );
}

/** The saved files: a pile of sheets. From "Count" on there is one more on top, made from the post. */
function Files({ step, run }: { step: number; run: number }) {
  const { x, y } = STATIONS.files;
  const sheets = [
    [0.04, 0.02],
    [-0.03, -0.03],
    [0.03, 0.04],
    [0, 0],
  ];
  const sheet = (dx: number, dy: number, level: number) => box(x - 0.62 + dx, y - 0.48 + dy, x + 0.62 + dx, y + 0.48 + dy, level * 0.13, level * 0.13 + 0.07);
  return (
    <>
      {sheets.map(([dx, dy], level) => (
        <Block key={level} lit={level === sheets.length - 1} faces={sheet(dx, dy, level)} />
      ))}
      {/* The lines of the top sheet are set in, like the lines of a JSON file. */}
      <g transform={onTop(x - 0.62, y - 0.48, 0.46)}>
        <path className={INK_LINE} d="M10 13H26M19 25H56M19 37H46" />
      </g>
      {step >= COUNT && (
        <g key={step === COUNT ? run : "kept"} className={`iso-post${step === COUNT ? " iso-drop" : ""}`} style={wait(TRAVEL + 150)}>
          <Block faces={sheet(0.02, -0.02, 4)} />
        </g>
      )}
    </>
  );
}

/** The site: a browser window standing on a foot. In "Show" its chart draws: last year hatched, this year orange. */
function Site({ step, run, hatch }: { step: number; run: number; hatch: string }) {
  const { x, y, top } = STATIONS.page;
  const pairs = [
    { at: 12, before: 34, now: 27 },
    { at: 38, before: 24, now: 31 },
    { at: 64, before: 40, now: 33 },
  ];
  const floor = 68;
  return (
    <>
      <Block faces={box(x - 0.8, y - 0.34, x + 0.8, y + 0.34, 0, 0.08)} />
      <Block lit faces={box(x - 0.75, y - 0.05, x + 0.75, y + 0.05, 0.08, top)} />
      <g transform={onLeft(x - 0.75, y + 0.05, top)}>
        <path className="fill-none [stroke:var(--face-edge)]" d="M0 16H90" />
        {[9, 16, 23].map((cx) => (
          <circle key={cx} cx={cx} cy="8" r="2" className="[fill:var(--face-edge)]" />
        ))}
        <path className={EDGE_LINE} d={`M8 ${floor + 0.5}H82`} />
        {step === SHOW ? (
          <g key={run}>
            {pairs.map((pair, position) => (
              <g key={pair.at}>
                <rect className="iso-rise [stroke:var(--hatch-edge)]" x={pair.at} y={floor - pair.before} width="9" height={pair.before} rx="1.5" fill={`url(#${hatch})`} style={wait(TRAVEL + 200 + position * 90)} />
                <rect className="iso-rise fill-accent" x={pair.at + 11} y={floor - pair.now} width="9" height={pair.now} rx="1.5" style={wait(TRAVEL + 320 + position * 90)} />
              </g>
            ))}
          </g>
        ) : (
          // Before the site is built its page is empty: the places of the bars, in grey.
          pairs.map((pair) => <path key={pair.at} className="fill-none [stroke:var(--face-right)] [stroke-linecap:round] [stroke-width:7]" d={`M${pair.at + 4.5} ${floor - 8}V${floor - 5}M${pair.at + 15.5} ${floor - 8}V${floor - 5}`} />)
        )}
      </g>
    </>
  );
}

/** The plain icons on the signs, each drawn in a square of 22. They are this site's own drawings, not anyone's logo. */
const ICONS: Record<Exclude<Place, "neon">, ReactNode> = {
  hn: <path d="M4.5 5h13A1.5 1.5 0 0 1 19 6.5v7a1.5 1.5 0 0 1-1.5 1.5H11l-4 3.2V15H4.5A1.5 1.5 0 0 1 3 13.5v-7A1.5 1.5 0 0 1 4.5 5zM7 8.7h8M7 11.6h5" />,
  code: <path d="M5 7l4.6 4L5 15M12.2 15.5h5.3" />,
  claude: <path d="M11 6.4C9.3 5.2 7.2 4.8 4 4.8V16c3.2 0 5.3.4 7 1.6 1.7-1.2 3.8-1.6 7-1.6V4.8c-3.2 0-5.3.4-7 1.6zM11 6.4v11.2" />,
  files: <path d="M8.6 4.5c-1.8 0-2.3.9-2.3 2.2v2.1c0 1.2-.7 2.2-2.2 2.2 1.5 0 2.2 1 2.2 2.2v2.1c0 1.3.5 2.2 2.3 2.2M13.4 4.5c1.8 0 2.3.9 2.3 2.2v2.1c0 1.2.7 2.2 2.2 2.2-1.5 0-2.2 1-2.2 2.2v2.1c0 1.3-.5 2.2-2.3 2.2" />,
  page: <path d="M5.5 17v-5M11 17V5.5M16.5 17V9" strokeWidth="2.6" />,
};

const PLATE = 44;

/**
 * The sign over a block and its name. The sign is flat, facing the reader, so
 * what is on it is never tilted: Neon's sign carries Neon's own symbol, and
 * the rules for it (components/site/neon-mark.tsx) ask for exactly that.
 */
function Sign({ place, on }: { place: Place; on: boolean }) {
  const station = STATIONS[place];
  const [cx, roof] = at(station.x, station.y, station.top);
  const [, ground] = at(station.x, station.y);
  const middle = roof - 14 - PLATE / 2;
  const name = station.above ? middle - PLATE / 2 - 23 : ground + station.half * UNIT + 22;
  return (
    <g className="iso-station" data-on={on ? "" : undefined}>
      <path className="iso-stem" d={`M${cx} ${middle + PLATE / 2}V${roof}`} />
      <rect className="iso-plate" x={cx - PLATE / 2} y={middle - PLATE / 2} width={PLATE} height={PLATE} rx="13" />
      {place === "neon" ? (
        // 14 wide on a plate of 44: 15 of clear space on every side, more than the symbol is high.
        <NeonMark x={cx - 7} y={middle - 7} size={14} />
      ) : (
        <g className="iso-icon" transform={`translate(${cx - 11} ${middle - 11})`}>
          {ICONS[place]}
        </g>
      )}
      <text className="iso-name" x={cx} y={name} textAnchor="middle">
        {station.name}
      </text>
      <text className="iso-sub" x={cx} y={name + 16} textAnchor="middle">
        {station.sub}
      </text>
    </g>
  );
}

/* ---------------------------------------------------------------- the close-up */

const whole = (value: number) => Math.round(value).toLocaleString("en-US");
const percent = (part: number, of: number) => `${((part / of) * 100).toFixed(1)}%`;

/** When the words of a field light up in the post, and when its row arrives beside it. */
const fieldDelay = (id: FieldId) => FIRST_FIELD + FIELDS.findIndex((field) => field.id === id) * FIELD_GAP;

/** The post, as it was written. From "Read" on, the words each field was read from are lit. */
function Comment({ step, run, comments }: { step: number; run: number; comments: number }) {
  const read = run === 0 || step < READ ? undefined : step === READ ? "now" : "done";
  return (
    <figure className="order-2 self-start rounded-well bg-well p-4 sm:p-5 lg:order-1">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs leading-snug text-ink-2">
        <span>
          <Marked text={`One comment of ${key(whole(comments))} in the ${POST.monthName} thread`} />
        </span>
        <a href={POST.url} rel="noreferrer" className="num underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent">
          Hacker News, #{POST.id}
        </a>
      </figcaption>
      {/* Keyed by the run, so the words light up again when the step is played again. */}
      <blockquote key={read === "now" ? run : "still"} data-read={read} className="mt-3 flex flex-col gap-2.5 text-[13px] leading-relaxed text-ink-2">
        {POST.excerpt.map((paragraph, line) => (
          <p key={line}>
            {paragraph.map((piece, position) =>
              "field" in piece && piece.field ? (
                <span key={position} className="iso-mark" style={wait(fieldDelay(piece.field))}>
                  {piece.text}
                </span>
              ) : (
                piece.text
              ),
            )}
          </p>
        ))}
      </blockquote>
    </figure>
  );
}

/** The fields read from the post. In "Check" each has a tick: it matches the label written by hand. */
function Fields({ ticks, moving }: { ticks: boolean; moving: boolean }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 text-[13px] leading-snug">
      {FIELDS.map((field, position) => (
        <div key={field.id} className={`col-span-3 grid grid-cols-subgrid items-baseline border-t border-line py-[7px] first:border-t-0 ${moving && !ticks ? "iso-row" : ""}`} style={wait(FIRST_FIELD + position * FIELD_GAP)}>
          <dt className="font-mono text-[11.5px] text-ink-2">{field.key}</dt>
          <dd className="font-medium text-ink">{field.value}</dd>
          <dd className={`self-center text-accent-ink ${ticks ? (moving ? "iso-row" : "") : "invisible"}`} style={wait(FIRST_FIELD + position * 200)} aria-hidden={!ticks}>
            <svg viewBox="0 0 12 12" className="size-3.5" role="img" aria-label="matches the hand label">
              <path d="M2.5 6.4 5 8.8 9.6 3.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** One large number of a step, and what it counts. */
function Tally({ value, children }: { value: string; children: ReactNode }) {
  return (
    <div>
      <p className="figure text-[48px] text-ink">{value}</p>
      <p className="mt-2 max-w-[44ch] text-[13px] leading-snug text-ink-2">{children}</p>
    </div>
  );
}

/** Small print under the body of a step. */
function Note({ text }: { text: string }) {
  return (
    <p className="mt-4 max-w-[52ch] text-[13px] leading-snug text-ink-2">
      <Marked text={text} />
    </p>
  );
}

/** A value before a rule and after it. On a narrow screen the two wrap under each other. */
function Rule({ what, from, to, delay, moving }: { what: string; from: string; to: string; delay: number; moving: boolean }) {
  return (
    <div className={`col-span-2 grid grid-cols-subgrid items-baseline border-t border-line py-2.5 first:border-t-0 ${moving ? "iso-row" : ""}`} style={wait(delay)}>
      <dt className="text-ink-2">{what}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <span className="font-mono text-[12px] text-ink-2">{from}</span>
        <span aria-hidden className="text-ink-3">
          →
        </span>
        <span className="font-medium text-ink">{to}</span>
      </dd>
    </div>
  );
}

export interface BuiltSceneProps {
  counts: ExampleCounts;
  /** Monthly threads fetched, and the first and last of them. */
  threads: number;
  firstMonth: string;
  lastMonth: string;
  /** Comments read by the model, and what that cost. */
  posts: number;
  costUsd: number;
  /** Posts labelled by hand. */
  labelled: number;
  /** Saved queries. */
  queries: number;
  /** The page with the chart the post ends up in. */
  chartHref: string;
}

export function BuiltScene({ counts, threads, firstMonth, lastMonth, posts, costUsd, labelled, queries, chartHref }: BuiltSceneProps) {
  const [step, setStep] = useState(0);
  /** Counts the times a step was started. 0: nothing has played yet. A new number starts the motion of the step again. */
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const hatch = useId();

  // It plays once, the first time a good part of the scene is on screen. With "reduce motion" on it waits for a press.
  useEffect(() => {
    const node = scene.current;
    if (!node || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started.current) return;
        started.current = true;
        seen.disconnect();
        setRun(1);
        setPlaying(true);
      },
      { threshold: 0.4 },
    );
    seen.observe(node);
    return () => seen.disconnect();
  }, []);

  // While it plays, each step hands over to the next when its time is up. After the last one it stops.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (step === PLAY.length - 1) return setPlaying(false);
      setStep(step + 1);
      setRun((count) => count + 1);
    }, PLAY[step].ms);
    return () => clearTimeout(timer);
  }, [playing, step, run]);

  function jump(to: number) {
    started.current = true;
    setPlaying(false);
    setStep(to);
    setRun((count) => count + 1);
  }

  function toggle() {
    started.current = true;
    if (playing) return setPlaying(false);
    if (step === PLAY.length - 1) setStep(0);
    setRun((count) => count + 1);
    setPlaying(true);
  }

  const live = run > 0;
  const on = (place: Place) => live && PLAY[step].on.includes(place);
  const [sx, sy] = focus(step);

  const travellers = (back: boolean) =>
    !live
      ? null
      : PLAY[step].legs
          .filter((leg) => isBack(leg) === back)
          .map((leg, position) => {
            const { from, to, rest } = ends(leg);
            const path = { "--x0": `${from[0]}px`, "--y0": `${from[1]}px`, "--x1": `${to[0]}px`, "--y1": `${to[1]}px`, "--xr": `${rest[0]}px`, "--yr": `${rest[1]}px`, "--d": `${leg.d}ms`, "--t": `${leg.t ?? TRAVEL}ms` } as CSSProperties;
            return (
              <g key={`${run}-${position}`} className="iso-go" data-main={leg.main ? "" : undefined} style={path}>
                <Token kind={leg.kind} />
              </g>
            );
          });

  const station = (place: Place, drawing: ReactNode) => (
    <g className="iso-station" data-on={on(place) ? "" : undefined}>
      {drawing}
    </g>
  );

  const widest = Math.max(counts.now.posts / counts.now.of, counts.before.posts / counts.before.of);
  const width = (year: { posts: number; of: number }) => `${(year.posts / year.of / widest) * 100}%`;

  /** The right side of the close-up, one entry a step. */
  const panels: ReactNode[] = [
    <>
      <Tally value={whole(counts.threadComments)}>comments came back in one call: the whole {POST.monthName} thread.</Tally>
      <Note text={`${key(`${threads} threads`)} were fetched this way, from ${firstMonth} to ${lastMonth}.`} />
    </>,
    <>
      <Tally value={whole(posts)}>comments are kept in the database, word for word.</Tally>
      <Note text="When a rule changes later, the posts are read again from here. Nothing is fetched twice." />
    </>,
    <>
      <Fields ticks={false} moving={live && step === READ} />
      <Note text={`It read all ${key(`${whole(posts)} comments`)} this way, for ${key(`$${costUsd.toFixed(2)}`)}.`} />
    </>,
    <>
      <Fields ticks moving={live && step === CHECK} />
      <Note text={`${key(`${labelled} posts`)} were labelled by hand, and this is one of them. Every field here matches its label.`} />
    </>,
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 text-[13px] leading-snug">
        <Rule what="Technology" from="golang" to="Go" delay={TRAVEL + 300} moving={live} />
        <Rule what="Pay" from="$80k-$110k+" to="$80,000 to $110,000 a year" delay={TRAVEL + 520} moving={live} />
        <Rule what="Company" from={`${counts.companyMonths} months of posts`} to="1 company" delay={TRAVEL + 740} moving={live} />
      </dl>
      <Note text={`No model here, so changing a rule costs nothing. This post already wrote ${key("Go")}; another one's ${key("golang")} is counted with it.`} />
    </>,
    <>
      <Tally value={whole(counts.now.posts)}>
        job posts of {counts.now.year} name {FOLLOWED}. This post is one of them.
      </Tally>
      <Note text={`One SQL query a chart: ${key(`${queries} queries`)}, each saved as a file with its result.`} />
    </>,
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
        <p className="col-span-2 mb-1 text-[13px] leading-tight text-ink">{FOLLOWED}, share of job posts</p>
        <div className={`h-3.5 rounded-r-mark bg-accent ${live ? "draw-right" : ""}`} style={{ width: width(counts.now), ...wait(TRAVEL + 300) }} />
        <span className="num text-right text-[13px] leading-none font-medium text-ink">
          {percent(counts.now.posts, counts.now.of)} in {counts.now.year}
        </span>
        <div className={`hatch h-3.5 rounded-r-mark ${live ? "draw-fade" : ""}`} style={{ width: width(counts.before), ...wait(TRAVEL + 200) }} />
        <span className="num text-right text-[13px] leading-none text-ink-2">
          {percent(counts.before.posts, counts.before.of)} in {counts.before.year}
        </span>
      </div>
      <Note text={`This post is one of the ${key(whole(counts.now.posts))} behind the orange bar. A visit reads a file: no database is asked.`} />
      <p className="mt-3 text-[13px]">
        <Link href={chartHref} className="font-medium text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent">
          See the chart on the Technology page
        </Link>
      </p>
    </>,
  ];

  return (
    <Sheet>
      {/* The button that plays the steps sits in the top right corner of the card, where the other cards have their share button. Its width is fixed, so "Play", "Pause" and "Replay" do not move the title. */}
      <CardHead title="From a comment to a chart" line="One real job post, followed through every step of the build.">
        <button type="button" onClick={toggle} className="press min-w-[5.5rem] cursor-pointer rounded-full border border-line bg-sheet px-3.5 py-2 text-[13px] leading-none font-medium text-ink transition-colors duration-150 hover:border-ink">
          {playing ? "Pause" : step === PLAY.length - 1 ? "Replay" : "Play"}
        </button>
      </CardHead>

      {/* 1. The scene. */}
      <div ref={scene} className="iso mt-4 overflow-hidden rounded-well" style={{ "--sx": `${sx}px`, "--sy": `${sy}px` } as CSSProperties}>
        <svg
          viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
          preserveAspectRatio="xMidYMid slice"
          className="block aspect-square w-full sm:aspect-[16/10] md:aspect-[940/450]"
          role="img"
          aria-label="A drawing of the build as six blocks joined by roads. A script fetches the thread from Hacker News and saves every comment in Neon. Claude reads each comment into fields. Scripts check and clean the fields, SQL counts them into saved files, and the site is built from those files."
        >
          <defs>
            <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" className="[fill:var(--face-top)]" />
              <path d="M0 0V5" className="[stroke:var(--hatch)] [stroke-width:2.4]" />
            </pattern>
          </defs>
          <g className="iso-cam">
            {/* The ground: a pad under each block, and the roads. The road of the step is dotted in orange. */}
            {PLACES.map((place) => (
              <polygon key={place} className="iso-pad" points={diamond(STATIONS[place].x, STATIONS[place].y, STATIONS[place].half + 0.26)} />
            ))}
            {ROADS.map(([a, b]) => {
              const [from, to] = [at(STATIONS[a].x, STATIONS[a].y), at(STATIONS[b].x, STATIONS[b].y)];
              const line = `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
              return (
                <g key={`${a}-${b}`} fill="none">
                  <path className="iso-road" d={line} />
                  <path className="iso-dash" d={line} data-on={on(a) && on(b) ? "" : undefined} />
                </g>
              );
            })}

            {/* Far to near, so a nearer block hides what goes behind it. */}
            {station("files", <Files step={live ? step : -1} run={run} />)}
            {travellers(true)}
            {station("hn", <Thread />)}
            {station("neon", <Database />)}
            {station("page", <Site step={live ? step : -1} run={run} hatch={hatch} />)}
            {travellers(false)}
            {station("code", <Scripts />)}
            {station("claude", <Reader reading={live && step === READ} run={run} />)}

            {PLACES.map((place) => (
              <Sign key={place} place={place} on={on(place)} />
            ))}
          </g>
        </svg>
      </div>

      {/* 2. The steps, in one row that wraps on a phone. */}
      <ol className="mt-4 flex flex-wrap items-center gap-1.5">
        {SCENE_STEPS.map((name, position) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => jump(position)}
              aria-current={position === step ? "step" : undefined}
              className={`press relative cursor-pointer rounded-full border px-3 py-1.5 text-[13px] leading-none whitespace-nowrap transition-colors duration-150 select-none ${position === step ? "border-ink bg-ink text-sheet" : "border-transparent bg-well text-ink hover:border-line"}`}
            >
              <span className="num mr-1.5 opacity-60">{position + 1}</span>
              {name}
              {playing && position === step && <span key={run} aria-hidden className="iso-progress absolute inset-x-3 bottom-[3px] h-0.5 rounded-full bg-accent" style={{ "--t": `${PLAY[step].ms}ms` } as CSSProperties} />}
            </button>
          </li>
        ))}
      </ol>

      {/* 3. The close-up: the post, and what this step makes of it. On a narrow screen the step comes first: it is what changes. */}
      <div className="mt-5 grid gap-x-8 gap-y-5 lg:grid-cols-2">
        <Comment step={step} run={run} comments={counts.threadComments} />
        <div className="order-1 grid lg:order-2" aria-live={playing ? "off" : "polite"}>
          {panels.map((body, position) => (
            // Every panel keeps its place in the same cell, so the card is as high in every step and nothing below it moves.
            <section key={SCENE_STEPS[position]} className={`col-start-1 row-start-1 ${position === step ? "" : "invisible"}`} aria-hidden={position !== step}>
              <div key={position === step ? run : "rest"} className={position === step && live ? "draw-fade" : undefined}>
                <h4 className="flex items-center gap-2.5 font-display text-[19px] leading-7 font-head tracking-title text-ink">
                  <span aria-hidden className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] leading-none font-medium text-sheet">
                    {position + 1}
                  </span>
                  {SCENE_STEPS[position]}
                </h4>
                <p className="mt-1.5 text-[13px] leading-snug text-ink-2">{PLAY[position].line}</p>
                <div className="mt-4">{body}</div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
