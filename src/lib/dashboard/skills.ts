/**
 * The skill gap: how a stack of technologies stands against the roles of a year.
 *
 * The data is one saved file, db/metrics/skill-roles.sql: a row for each role
 * that names a technology, with its year, kind of role, work mode and pay.
 * Everything a visitor sees is counted from those rows in their own browser,
 * so picking a stack asks the database nothing.
 *
 * The rule of the page: a role MATCHES a stack when the stack holds at least
 * half of the technologies the role names. A list of technologies in a job
 * post is a wish list, so "all of them" would match almost nothing, and "any
 * one" almost everything.
 *
 * This file imports no saved file itself. The page passes the rows in, so the
 * same code runs on the server (for the first paint) and in the browser.
 */
import { key } from "./emphasis";
import type { YearFigure, YearPair } from "./figures";

/** The headline of the page. It is what a visitor gets, so it has no number in it. The page and its link preview picture both use it. */
export const SKILL_HEADLINE = `Learn one more skill. ${key("Match more jobs.")}`;

export interface SkillRole {
  year: string;
  family: string;
  scope: string;
  /** US dollars a year, or null when the role states no pay. */
  pay: number | null;
  skills: string[];
  /** A number that tells one company from another, or null when the post names none. Used to count companies, never to name one. */
  company: number | null;
}

export interface SkillFilters {
  role_family: string; // "all" for every kind of role
  scope: string; // "all" for any work mode
}

/** Under this many roles, a share says little, so the page states none. */
export const MIN_ROLES = 20;
/** Under this many salaries, a median says little. The pay page uses the same number. */
export const MIN_PAID = 5;

/** The rows of the saved file as objects. Columns are found by name, so a query that adds a column breaks nothing. */
export function readSkillRoles(metric: { columns: string[]; rows: unknown[][] }): SkillRole[] {
  const at = (name: string) => {
    const position = metric.columns.indexOf(name);
    if (position === -1) throw new Error(`skill-roles has no "${name}" column.`);
    return position;
  };
  const [year, family, scope, pay, skills, company] = [at("year"), at("role_family"), at("scope"), at("salary_usd"), at("technologies"), at("company")];
  return metric.rows.map((row) => ({
    year: String(row[year]),
    family: String(row[family]),
    scope: String(row[scope]),
    pay: typeof row[pay] === "number" ? (row[pay] as number) : null,
    skills: row[skills] as string[],
    company: typeof row[company] === "number" ? (row[company] as number) : null,
  }));
}

const inFilters = (role: SkillRole, filters: SkillFilters) =>
  (filters.role_family === "all" || role.family === filters.role_family) && (filters.scope === "all" || role.scope === filters.scope);

/** How many of a role's technologies the stack holds. */
function knownIn(role: SkillRole, stack: ReadonlySet<string>): number {
  let known = 0;
  for (const skill of role.skills) if (stack.has(skill)) known++;
  return known;
}

/** The rule of the page: at least half of the technologies a role names, and at least one. */
export const isMatch = (named: number, known: number): boolean => known > 0 && 2 * known >= named;

/** The middle value; the mean of the two middle values when the count is even. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export interface Standing {
  /** The roles looked at. */
  roles: number;
  matched: number;
  /** Roles that do not match, and would with one more of their technologies. */
  oneShort: number;
  /** The median pay of the matching roles that state pay; null under MIN_PAID of them. */
  pay: number | null;
  paid: number;
  /** The companies behind the roles, and how many of them have at least one role that matches. A role with no company named is not counted here. */
  companies: number;
  companiesMatched: number;
}

export function standing(roles: SkillRole[], stack: ReadonlySet<string>): Standing {
  let matched = 0;
  let oneShort = 0;
  const pays: number[] = [];
  const companies = new Set<number>();
  const companiesMatched = new Set<number>();
  for (const role of roles) {
    const known = knownIn(role, stack);
    if (role.company !== null) companies.add(role.company);
    if (isMatch(role.skills.length, known)) {
      matched++;
      if (role.pay !== null) pays.push(role.pay);
      if (role.company !== null) companiesMatched.add(role.company);
    } else if (isMatch(role.skills.length, known + 1)) oneShort++;
  }
  return { roles: roles.length, matched, oneShort, pay: pays.length >= MIN_PAID ? median(pays) : null, paid: pays.length, companies: companies.size, companiesMatched: companiesMatched.size };
}

export interface Gain {
  skill: string;
  /** Roles that do not match now and would with this technology added. */
  gain: number;
  /** Roles that name it. */
  named: number;
}

/**
 * Every technology outside the stack, with what adding it would win. The best
 * comes first: most roles won, then most roles that name it, then the name.
 */
export function gains(roles: SkillRole[], stack: ReadonlySet<string>): Gain[] {
  const found = new Map<string, Gain>();
  for (const role of roles) {
    const known = knownIn(role, stack);
    const named = role.skills.length;
    const wins = !isMatch(named, known) && isMatch(named, known + 1);
    for (const skill of role.skills) {
      if (stack.has(skill)) continue;
      let entry = found.get(skill);
      if (!entry) found.set(skill, (entry = { skill, gain: 0, named: 0 }));
      entry.named++;
      if (wins) entry.gain++;
    }
  }
  return [...found.values()].sort((a, b) => b.gain - a.gain || b.named - a.named || a.skill.localeCompare(b.skill));
}

/**
 * A technology the stack already covers is never offered as a step: whoever
 * writes TypeScript writes JavaScript, so "learn JavaScript next" is no advice.
 * Only the advice changes. The match is counted as before: a role that names
 * JavaScript still names it, and a visitor can still add it by hand.
 */
export const COVERED_BY: Readonly<Record<string, readonly string[]>> = { JavaScript: ["TypeScript"] };
const covered = (skill: string, stack: ReadonlySet<string>): boolean => (COVERED_BY[skill] ?? []).some((name) => stack.has(name));

/**
 * A short path: the best technology to add, then the best one after that, and
 * so on. Each step is picked with the earlier steps already in the stack, so
 * the second step is not just the runner-up of the first.
 * A step that wins no role ends the path.
 */
export function path(roles: SkillRole[], stack: ReadonlySet<string>, steps = 3): { skill: string; matched: number; companies: number }[] {
  const grown = new Set(stack);
  const taken: { skill: string; matched: number; companies: number }[] = [];
  for (let step = 0; step < steps; step++) {
    const best = gains(roles, grown).find((entry) => !covered(entry.skill, grown));
    if (!best || best.gain === 0) break;
    grown.add(best.skill);
    const after = standing(roles, grown);
    taken.push({ skill: best.skill, matched: after.matched, companies: after.companiesMatched });
  }
  return taken;
}

/** How many of the roles name each technology. */
export function namedIn(roles: SkillRole[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const role of roles) for (const skill of role.skills) counts.set(skill, (counts.get(skill) ?? 0) + 1);
  return counts;
}

/** The technologies of a year, the most named first. */
export function mostNamed(all: SkillRole[], year: string, limit?: number): string[] {
  const counts = namedIn(all.filter((role) => role.year === year));
  const names = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b));
  return limit === undefined ? names : names.slice(0, limit);
}

const percent = (part: number, whole: number): number | null => (whole > 0 ? (100 * part) / whole : null);

export interface SkillReport {
  /** Roles of each year that name a technology, within the filters. */
  roles: { now: number; before: number };
  /** False when this year has too few roles within the filters to state a share. */
  enough: boolean;
  /** This year's matching roles, as a count. */
  matched: number;
  /** Share of roles that match, in percent. */
  match: YearFigure;
  /** Share of roles one technology short of a match, in percent. */
  short: YearFigure;
  /** Median pay of the matching roles, in US dollars a year. */
  pay: YearFigure;
  /** This year's companies with a role within the filters, and how many of them have a role that matches. */
  companies: { matched: number; all: number };
  /** What to add: the technologies that win the most roles this year. */
  next: { skill: string; roles: number; points: number; named: YearFigure }[];
  /**
   * The stack as it is (skill null), then each step of the path. Every entry
   * says what matches once that step is taken: the share of roles, the roles
   * and the companies. A step also says how often its technology is named.
   */
  path: { skill: string | null; share: number; matched: number; companies: number; named: YearFigure | null }[];
  /** Each technology of the stack: the share of roles that name it. */
  mine: ({ skill: string } & YearFigure)[];
  /** Each kind of role, within the work mode: the share of its roles that match. The role filter is left out here. */
  families: { family: string; share: number; roles: number; matched: number }[];
}

/**
 * Everything the skill gap page shows for one stack and one setting of the
 * filters. "Last year" figures use the same stack against last year's roles.
 */
export function skillReport(all: SkillRole[], years: YearPair, filters: SkillFilters, stack: string[], options: { next?: number; steps?: number } = {}): SkillReport {
  const held = new Set(stack);
  const now = all.filter((role) => role.year === years.now && inFilters(role, filters));
  const before = all.filter((role) => role.year === years.before && inFilters(role, filters));
  const [standingNow, standingBefore] = [standing(now, held), standing(before, held)];
  const enough = now.length >= MIN_ROLES;
  const share = (part: number, of: Standing) => (of.roles >= MIN_ROLES ? percent(part, of.roles) : null);
  const [namedNow, namedBefore] = [namedIn(now), namedIn(before)];
  const named = (skill: string): YearFigure => ({
    now: enough ? percent(namedNow.get(skill) ?? 0, now.length) : null,
    before: before.length >= MIN_ROLES ? percent(namedBefore.get(skill) ?? 0, before.length) : null,
  });

  const next = enough
    ? gains(now, held)
        .filter((entry) => entry.gain > 0 && !covered(entry.skill, held))
        .slice(0, options.next ?? 8)
        .map((entry) => ({ skill: entry.skill, roles: entry.gain, points: (100 * entry.gain) / now.length, named: named(entry.skill) }))
    : [];

  const steps = enough ? path(now, held, options.steps ?? 3) : [];
  const walked = enough
    ? [
        { skill: null, share: (100 * standingNow.matched) / now.length, matched: standingNow.matched, companies: standingNow.companiesMatched, named: null },
        ...steps.map((step) => ({ skill: step.skill, share: (100 * step.matched) / now.length, matched: step.matched, companies: step.companies, named: named(step.skill) })),
      ]
    : [];

  // By kind of role: this year, within the work mode only, so the list shows where else the stack fits.
  const byFamily = new Map<string, SkillRole[]>();
  for (const role of all) {
    if (role.year !== years.now || !inFilters(role, { role_family: "all", scope: filters.scope })) continue;
    const group = byFamily.get(role.family);
    if (group) group.push(role);
    else byFamily.set(role.family, [role]);
  }
  const families = [...byFamily.entries()]
    .filter(([, roles]) => roles.length >= MIN_ROLES)
    .map(([family, roles]) => {
      const matched = standing(roles, held).matched;
      return { family, share: (100 * matched) / roles.length, roles: roles.length, matched };
    })
    .sort((a, b) => b.share - a.share || b.roles - a.roles || a.family.localeCompare(b.family));

  return {
    roles: { now: now.length, before: before.length },
    enough,
    matched: standingNow.matched,
    match: { now: share(standingNow.matched, standingNow), before: share(standingBefore.matched, standingBefore) },
    short: { now: share(standingNow.oneShort, standingNow), before: share(standingBefore.oneShort, standingBefore) },
    pay: { now: enough ? standingNow.pay : null, before: before.length >= MIN_ROLES ? standingBefore.pay : null },
    companies: { matched: standingNow.companiesMatched, all: standingNow.companies },
    next,
    path: walked,
    mine: stack.map((skill) => ({ skill, ...named(skill) })).sort((a, b) => (b.now ?? -1) - (a.now ?? -1) || a.skill.localeCompare(b.skill)),
    families,
  };
}

/**
 * What each technology outside the stack would win: the roles of this year
 * that do not match now and would with it added. It is the number printed
 * beside a technology: "Rust +192".
 * A technology no role names within the filters is not in the map; with too
 * few roles the map is empty.
 */
export function winsOf(all: SkillRole[], years: YearPair, filters: SkillFilters, stack: string[]): Map<string, number> {
  const now = all.filter((role) => role.year === years.now && inFilters(role, filters));
  if (now.length < MIN_ROLES) return new Map();
  return new Map(gains(now, new Set(stack)).map((entry) => [entry.skill, entry.gain]));
}

export interface Preview {
  /** The technologies that would be added, as they were asked for. */
  add: string[];
  /** This year's matching roles with them in the stack, and the share of the roles that is, in percent. */
  matched: number;
  share: number;
  /** Roles that do not match now and would then. */
  gained: number;
  /** The companies with a matching role then, and how many of them have none now. */
  companies: number;
  companiesGained: number;
  /** The median pay of the matching roles then; null under MIN_PAID salaries. */
  pay: number | null;
  /** Where the gained roles are: each kind of role that gains at least one, the most first. */
  byFamily: { family: string; gained: number }[];
}

/**
 * What a set of technologies would change, before it is added: a dry run.
 * The set is counted together, in one go. That is not the sum of each one
 * added alone. It can be less: a role one technology short is won by either
 * of two, and counts once. It can be more: a role that names four
 * technologies and matches none of them needs two of the set at once.
 * A technology already in the stack changes nothing. With too few roles
 * within the filters there is no answer (null), as everywhere on the page.
 */
export function previewOf(all: SkillRole[], years: YearPair, filters: SkillFilters, stack: string[], add: string[]): Preview | null {
  const now = all.filter((role) => role.year === years.now && inFilters(role, filters));
  if (now.length < MIN_ROLES) return null;
  const held = new Set(stack);
  const grown = new Set([...stack, ...add]);
  const [before, after] = [standing(now, held), standing(now, grown)];
  const gainedIn = new Map<string, number>();
  for (const role of now) {
    const named = role.skills.length;
    if (!isMatch(named, knownIn(role, held)) && isMatch(named, knownIn(role, grown))) gainedIn.set(role.family, (gainedIn.get(role.family) ?? 0) + 1);
  }
  return {
    add,
    matched: after.matched,
    share: (100 * after.matched) / now.length,
    gained: after.matched - before.matched,
    companies: after.companiesMatched,
    companiesGained: after.companiesMatched - before.companiesMatched,
    pay: after.pay,
    byFamily: [...gainedIn].map(([family, gained]) => ({ family, gained })).sort((a, b) => b.gained - a.gained || a.family.localeCompare(b.family)),
  };
}

/**
 * The homes set by hand. The count gives a technology to the kind of role
 * whose companies name it most often. For most that is right (React is
 * frontend, Kubernetes is DevOps). For these few the shares are within a point
 * of each other, and the count put them where no developer would look:
 *
 *   C, C++            systems languages. Counted: DevOps (4.5% of its companies, against 3.9% of backend's).
 *   Git, GitHub       tools of every kind of role, so they have no home (null) and the map never offers them. Counted: Data.
 *   S3, EC2           AWS services. Counted: Data.
 *   Flask, Temporal   a web framework and a workflow engine. Counted: Data.
 *   Supabase          a hosted database. Counted: Mobile.
 *   Vercel            where frontends are hosted. Counted: AI and ML.
 *
 * Keep the list short: a home goes here only when the counted one is plainly wrong.
 */
export const HOMES_BY_HAND: Readonly<Record<string, string | null>> = {
  C: "backend",
  "C++": "backend",
  Git: null,
  GitHub: null,
  S3: "devops_infra",
  EC2: "devops_infra",
  Flask: "backend",
  Temporal: "backend",
  Supabase: "backend",
  Vercel: "frontend",
};

/**
 * The home of each technology: the kind of role whose companies name it most
 * often. React's home is frontend; Kubernetes' is DevOps.
 *
 * It is counted in companies, as a share of the companies hiring that kind of
 * role. Counted in roles, one company that posts the same role every month
 * would decide the home by itself; and without the share, the kind with the
 * most companies would win everything.
 *
 * Only the kinds passed in can be a home. A tie goes to the kind given first.
 * A technology named by under `min` companies has no home: too few to say
 * where it belongs. A role with no company named is not counted.
 *
 * A few homes are then set by hand (HOMES_BY_HAND), where the count is a near
 * tie that a handful of companies decide the wrong way.
 */
export function homesOf(all: SkillRole[], families: string[], min = 10, byHand: Readonly<Record<string, string | null>> = HOMES_BY_HAND): Map<string, string> {
  const hiring = new Map(families.map((family) => [family, new Set<number>()]));
  const naming = new Map<string, Map<string, Set<number>>>();
  for (const role of all) {
    const firms = hiring.get(role.family);
    if (!firms || role.company === null) continue;
    firms.add(role.company);
    for (const skill of role.skills) {
      let by = naming.get(skill);
      if (!by) naming.set(skill, (by = new Map()));
      let named = by.get(role.family);
      if (!named) by.set(role.family, (named = new Set()));
      named.add(role.company);
    }
  }
  const homes = new Map<string, string>();
  for (const [skill, by] of naming) {
    let total = 0;
    let home: string | null = null;
    let best = 0;
    for (const family of families) {
      const count = by.get(family)?.size ?? 0;
      total += count;
      const rate = count / (hiring.get(family)!.size || 1);
      if (rate > best) [home, best] = [family, rate];
    }
    if (home !== null && total >= min) homes.set(skill, home);
  }
  // By hand, and only for a technology the count gave a home: one named by too few companies still has none.
  for (const [skill, home] of Object.entries(byHand)) {
    if (!homes.has(skill)) continue;
    if (home === null) homes.delete(skill);
    else if (families.includes(home)) homes.set(skill, home);
  }
  return homes;
}

/**
 * A second home, set by hand. A technology has one home (homesOf), and a few
 * belong to more than one kind of work. Python is counted to Data, and it is
 * also the first language of AI and ML and one of the main ones of backend.
 * Only the starting stacks read this list. Keep it short.
 */
export const SECOND_HOMES: Readonly<Record<string, readonly string[]>> = { Python: ["ai_ml", "backend"] };

/**
 * A starting stack for one kind of role: the technologies that belong to that
 * kind of work, the ones its roles name most first.
 *
 * "Belongs" is the home of a technology (homesOf). Without it every kind of
 * role gets nearly the same list: Python and PostgreSQL are among the five
 * most named in frontend roles too, because a post lists the whole stack of
 * the company. A frontend developer starts from React and CSS, not from Python.
 */
export function starterOf(all: SkillRole[], year: string, family: string, homes: ReadonlyMap<string, string>, size = 5, second: Readonly<Record<string, readonly string[]>> = SECOND_HOMES): string[] {
  const counts = namedIn(all.filter((role) => role.year === year && role.family === family));
  return [...counts.keys()]
    .filter((skill) => homes.get(skill) === family || (second[skill] ?? []).includes(family))
    .sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b))
    .slice(0, size);
}

/** A name with no dot, dash or space in it: "Next.js" and "next js" are both "nextjs". Other signs stay, so "C++" is not "C". */
const joined = (text: string): string => text.toLowerCase().replace(/[\s._/-]/g, "");

/**
 * The names a search box offers for what was typed: the names that start with
 * the text first, then the names that hold it, each group in the order given
 * (the most named first). Capital letters do not matter. Names already taken
 * are left out.
 *
 * A name is also found without its dots, dashes and spaces: "nextjs" finds
 * "Next.js", "react-native" finds "React Native". That is how people type a
 * name, on a phone most of all. The text as typed is tried first, so ".net"
 * still starts ".NET".
 */
export function suggest(names: string[], text: string, taken: ReadonlySet<string>, limit = 8): string[] {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return [];
  const loose = joined(wanted);
  const starts: string[] = [];
  const holds: string[] = [];
  for (const name of names) {
    if (taken.has(name)) continue;
    const typed = name.toLowerCase().indexOf(wanted);
    const at = typed < 0 && loose ? joined(name).indexOf(loose) : typed;
    if (at === 0) starts.push(name);
    else if (at > 0 && holds.length < limit) holds.push(name);
    if (starts.length === limit) break;
  }
  return [...starts, ...holds].slice(0, limit);
}

/** A stack as the value of ?stack= in an address: names joined by commas, each made safe for a URL. */
export const stackToQuery = (stack: string[]): string => stack.map(encodeURIComponent).join(",");

/**
 * The stack an address asks for. A name is matched without regard to case
 * ("python" finds "Python"); a name no role uses is dropped, and so is a
 * repeat. `known` is every technology in the data.
 */
export function stackFromQuery(value: string | null, known: Iterable<string>): string[] {
  if (!value) return [];
  const byLower = new Map<string, string>();
  for (const name of known) byLower.set(name.toLowerCase(), name);
  const stack: string[] = [];
  for (const piece of value.split(",")) {
    const name = byLower.get(piece.trim().toLowerCase());
    if (name && !stack.includes(name)) stack.push(name);
  }
  return stack;
}
