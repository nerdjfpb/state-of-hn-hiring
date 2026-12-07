"use client";

/**
 * The state of the skill gap page, as one hook: the stack, the filters, the
 * roles once they have loaded, and everything counted from them. The page
 * itself (skill-gap.tsx and skill-manifest.tsx) only draws what this hook returns.
 *
 * How it works, in three steps:
 *   1. The server draws the page once, for an example stack (the five most
 *      named technologies). So the page has numbers at first paint, and
 *      without JavaScript.
 *   2. The browser then fetches one saved file, the roles and the technologies
 *      they name (src/data/metrics/skill-roles.json, about 100 KB on the wire).
 *   3. Every press after that is counted here, in the browser, from that file.
 *      No press asks the server or the database anything.
 *
 * The stack and the filters are kept in the address, so a result can be
 * shared as a link: /skill-gap?stack=Python,React&role=backend
 *
 * This file must not import lib/dashboard/years.ts or lib/metrics/files.ts:
 * they carry every saved metric file, and would send megabytes to the browser.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { YearPair } from "@/lib/dashboard/figures";
import {
  mostNamed,
  readSkillRoles,
  skillReport,
  stackFromQuery,
  stackToQuery,
  winsOf,
  type Preview,
  type SkillFilters,
  type SkillReport,
  type SkillRole,
} from "@/lib/dashboard/skills";

export interface SkillOption {
  value: string;
  label: string;
  /** The choice as words for the line above the headline: "Backend roles". Empty for "all". */
  words: string;
}

/** A starting point: the technologies of one kind of role that its posts name most. */
export interface StackPreset {
  /** The kind of role: "Frontend". */
  label: string;
  stack: string[];
}

/** What the server works out for the skill gap page, once, when the site is built. */
export interface SkillProps {
  years: YearPair;
  /** The most named technologies of this year, most named first: what the search box offers before the roles have loaded. */
  popular: string[];
  /** The stack the page opens with. */
  example: string[];
  /** The report for the example stack with no filter, worked out on the server. */
  initial: SkillReport;
  /** The roles a technology would win for the example stack: a name and its figure, for the names in `popular`. */
  initialWins: [string, number][];
  /** The starting points: one press fills the stack with the technologies of a kind of role. */
  starts: StackPreset[];
  /** How many technologies the data holds, for the search box before the roles have loaded. */
  nameCount: number;
  roleOptions: SkillOption[];
  scopeOptions: SkillOption[];
  /**
   * For the example stack with no filter, what would change with each of the
   * technologies to add (one at a time), and with the steps of the path together.
   * The page draws these until the roles have loaded.
   */
  initialPreviews: Preview[];
}

export const NO_FILTER: SkillFilters = { role_family: "all", scope: "all" };

/** A value as it is written in an address: remote_worldwide becomes remote-worldwide, as on the chart pages. */
const toSlug = (value: string) => value.replace(/_/g, "-");
const fromSlug = (slug: string) => slug.replace(/-/g, "_");
const noChange = () => () => {};

export function useSkillGap({ years, popular, example, initial, initialWins, roleOptions, scopeOptions }: SkillProps) {
  const [stack, setStack] = useState(example);
  /** False while the page shows its example stack. */
  const [own, setOwn] = useState(false);
  const [filters, setFilters] = useState(NO_FILTER);
  const [roles, setRoles] = useState<SkillRole[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** True once the visitor has pressed something. From then on the address no longer decides what is shown. */
  const touched = useRef(false);
  /** Whether the address asked for a stack or a filter. The server cannot know, so it says no. */
  const asked = useSyncExternalStore(
    noChange,
    () => window.location.search.length > 1,
    () => false,
  );

  // Step 2: fetch the roles, then read the stack and the filters the address asks for.
  useEffect(() => {
    let live = true;
    import("@/data/metrics/skill-roles.json")
      .then((file) => {
        if (!live) return;
        const rows = readSkillRoles(file.default as unknown as { columns: string[]; rows: unknown[][] });
        if (!touched.current) {
          const query = new URLSearchParams(window.location.search);
          if (query.has("stack")) {
            setStack(stackFromQuery(query.get("stack"), new Set(rows.flatMap((role) => role.skills))));
            setOwn(true);
          }
          const role = fromSlug(query.get("role") ?? "all");
          const mode = fromSlug(query.get("mode") ?? "all");
          setFilters({
            role_family: roleOptions.some((option) => option.value === role) ? role : "all",
            scope: scopeOptions.some((option) => option.value === mode) ? mode : "all",
          });
        }
        setRoles(rows);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [roleOptions, scopeOptions]);

  /** The stack and the filters as the end of an address: "?stack=Python,React&role=backend", or nothing. The example stack is left out of it. */
  const query = useMemo(() => {
    if (!roles) return "";
    const pieces: string[] = [];
    if (own) pieces.push(`stack=${stackToQuery(stack)}`);
    if (filters.role_family !== "all") pieces.push(`role=${toSlug(filters.role_family)}`);
    if (filters.scope !== "all") pieces.push(`mode=${toSlug(filters.scope)}`);
    return pieces.length > 0 ? `?${pieces.join("&")}` : "";
  }, [roles, own, stack, filters]);

  // Keep the address in step, so the page as it stands is a link.
  useEffect(() => {
    if (!roles) return;
    const next = `${window.location.pathname}${query}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", next);
  }, [roles, query]);

  const filtered = filters.role_family !== "all" || filters.scope !== "all";
  /** The visitor (or the address) wants something the page cannot count yet: the roles are still on their way. */
  const waiting = roles === null && !failed && (asked || own || filtered);
  /** After the first view the charts change at once (the [data-settled] rule in tally.css). */
  const settled = roles !== null && (own || filtered);
  // Until the roles are here, the page shows what the server counted: the example stack, no filter.
  const view = useMemo(() => (roles ? { stack, own, filters } : { stack: example, own: false, filters: NO_FILTER }), [roles, stack, own, filters, example]);
  const report = useMemo(() => (roles ? skillReport(roles, years, filters, stack) : initial), [roles, years, filters, stack, initial]);

  /** Every technology in the data: this year's first, most named first. The list the box suggests from. */
  const names = useMemo(() => {
    if (!roles) return popular;
    const now = mostNamed(roles, years.now);
    const seen = new Set(now);
    return [...now, ...mostNamed(roles, years.before).filter((name) => !seen.has(name))];
  }, [roles, popular, years]);

  /** The roles each technology outside the stack would win: the figure printed beside it. Empty with too few roles. */
  const wins = useMemo(() => (roles ? winsOf(roles, years, filters, stack) : new Map(initialWins)), [roles, years, filters, stack, initialWins]);

  /** The stack is now the visitor's own: a technology added or taken out, a starting point, or "Clear stack". */
  function change(next: string[]) {
    touched.current = true;
    setStack(next);
    setOwn(true);
  }
  const toggle = (skill: string) => change(stack.includes(skill) ? stack.filter((name) => name !== skill) : [...stack, skill]);
  const addAll = (skills: string[]) => change([...stack, ...skills.filter((skill) => !stack.includes(skill))]);
  function pick(part: Partial<SkillFilters>) {
    touched.current = true;
    setFilters({ ...filters, ...part });
  }

  const roleWords = roleOptions.find((option) => option.value === view.filters.role_family)?.words ?? "";
  const scopeWords = scopeOptions.find((option) => option.value === view.filters.scope)?.words ?? "";
  /** The filters in words: "Backend roles, remote worldwide". Empty with no filter. */
  const words = [roleWords, roleWords ? scopeWords.toLowerCase() : scopeWords].filter(Boolean).join(", ");

  return { stack, own, filters, roles, failed, filtered, waiting, settled, view, report, names, wins, words, query, change, toggle, addAll, pick };
}

export type SkillState = ReturnType<typeof useSkillGap>;
