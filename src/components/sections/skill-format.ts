/**
 * How the skill gap page prints its numbers and lists. One place, so "+213"
 * reads the same in the diff, on a row and in the search box.
 */
import { formatValue } from "@/components/charts/format";

export const count = (value: number | null) => formatValue(value, "count");
export const percent = (value: number | null) => formatValue(value, "percent");
/** What a technology or a step would win, as it is printed: "+213". */
export const more = (roles: number | undefined) => `+${count(roles ?? 0)}`;
/** "1 role", "953 roles" */
export const things = (amount: number, one: string, many: string) => `${count(amount)} ${amount === 1 ? one : many}`;

/** A small label above a group of controls. */
export const LABEL = "text-[13px] leading-none text-ink-2";
