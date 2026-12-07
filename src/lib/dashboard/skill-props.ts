/**
 * What the server works out for the skill gap page, once, when the site is
 * built: the example stack and its report, the starting stacks, and the
 * previews of what one more technology would change.
 *
 * This file reads the saved metric files (years.ts, files.ts), so it runs on
 * the server only. A part that runs in the browser must not import it; the
 * shape it returns is declared in components/sections/skill-state.ts.
 */
import type { SkillOption, SkillProps, StackPreset } from "@/components/sections/skill-state";
import { metrics } from "@/lib/metrics/files";
import { ROLE_FAMILIES } from "@/lib/extraction/schema";
import { ROLE_FAMILY_LABELS, SCOPE_LABELS, SCOPES } from "./filters";
import { homesOf, mostNamed, previewOf, readSkillRoles, skillReport, starterOf, winsOf, type Preview, type SkillRole } from "./skills";
import { filterWords, yearPair } from "./years";

/** How many technologies the search box knows before the roles have loaded, and how many of them the example stack holds. */
const PICKS = 12;
const EXAMPLE = 5;
/** A starting stack holds up to five technologies, and at least four: under that, the kind of role has too little of its own to start from. */
const STARTER = 5;
const STARTER_MIN = 4;

/**
 * The kinds of role that have a stack of their own, each a starting point on
 * the page. "Full stack" and "Software engineer" are left out, because their
 * technologies are the frontend and backend ones again.
 */
const AREAS: { id: string; label: string }[] = [
  { id: "frontend", label: "Frontend" },
  { id: "backend", label: "Backend" },
  { id: "ai_ml", label: "AI and ML" },
  { id: "data", label: "Data" },
  { id: "devops_infra", label: "DevOps" },
  { id: "mobile", label: "Mobile" },
];

/**
 * A starting stack for each kind of role: the technologies that belong to
 * that kind of work, the ones its roles name most first (skills.ts,
 * starterOf). They come from the data, so they follow it when a month is added.
 */
function starters(roles: SkillRole[], year: string): StackPreset[] {
  const homes = homesOf(
    roles,
    AREAS.map((area) => area.id),
  );
  return AREAS.flatMap((area) => {
    const stack = starterOf(roles, year, area.id, homes, STARTER);
    return stack.length >= STARTER_MIN ? [{ label: area.label, stack }] : [];
  });
}

/** The kinds of role the overview offers as a start, in its order. */
const ON_OVERVIEW = ["Frontend", "Backend", "AI and ML"];
let onOverview: StackPreset[] | undefined;

/**
 * The starting stacks the overview links to: frontend, backend and AI. They
 * are the same stacks as on the skill gap page. Worked out once for the whole
 * build, because the overview is built again for every role and work mode.
 */
export function starterStacks(): StackPreset[] {
  if (onOverview) return onOverview;
  const all = starters(readSkillRoles(metrics["skill-roles"]), yearPair().now);
  onOverview = ON_OVERVIEW.flatMap((label) => all.filter((start) => start.label === label));
  return onOverview;
}

const NO_FILTER = { role_family: "all", scope: "all" };
const same = (one: string[], other: string[]) => one.length === other.length && one.every((name) => other.includes(name));

export function skillProps(): SkillProps {
  const years = yearPair();
  const roles = readSkillRoles(metrics["skill-roles"]);
  const popular = mostNamed(roles, years.now, PICKS);
  const example = popular.slice(0, EXAMPLE);
  const wins = winsOf(roles, years, NO_FILTER, example);

  // A starting stack that is the page's example, or the same as an earlier one, is left out.
  const starts: StackPreset[] = [];
  for (const start of starters(roles, years.now)) {
    if (!same(start.stack, example) && !starts.some((earlier) => same(earlier.stack, start.stack))) starts.push(start);
  }

  const roleOptions: SkillOption[] = ["all", ...ROLE_FAMILIES].map((value) => ({
    value,
    label: ROLE_FAMILY_LABELS[value],
    words: filterWords({ role_family: value, scope: "all", period: "all" }),
  }));
  const scopeOptions: SkillOption[] = ["all", ...SCOPES].map((value) => ({
    value,
    label: SCOPE_LABELS[value],
    words: filterWords({ role_family: "all", scope: value, period: "all" }),
  }));

  const initial = skillReport(roles, years, NO_FILTER, example);
  // The previews drawn before the roles have loaded: every step of the path alone, and the steps together.
  const steps = initial.path.flatMap((step) => (step.skill === null ? [] : [step.skill]));
  const initialPreviews = [...steps.map((skill) => [skill]), ...(steps.length > 1 ? [steps] : [])].flatMap((add): Preview[] => {
    const preview = previewOf(roles, years, NO_FILTER, example, add);
    return preview ? [preview] : [];
  });

  return {
    years,
    popular,
    example,
    initial,
    // The figure of every technology the search box can offer before the roles have loaded.
    initialWins: [...wins].filter(([name]) => popular.includes(name)),
    starts,
    nameCount: new Set(roles.flatMap((role) => role.skills)).size,
    roleOptions,
    scopeOptions,
    initialPreviews,
  };
}
