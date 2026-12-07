/**
 * Salaries: one comparable figure, US dollars a year.
 *
 * The post's own numbers stay as written (salary_min, salary_max, currency,
 * period). This adds a yearly US-dollar figure beside them, so that pay in
 * euros or by the month can sit in the same chart as "$150k".
 *
 * Exchange rates come from fx-rates.json: one average rate per currency per
 * month, saved by `pnpm fx:fetch`. A salary is converted at the rate of the
 * month it was posted in, so a move in the exchange rate does not look like a
 * move in pay.
 */
import fxRates from "./fx-rates.json";

export type RateTable = Record<string, Record<string, number>>;

const RATES: RateTable = fxRates.months;

/**
 * How many of each pay period make a year. Hourly and daily pay is left out on
 * purpose: the post does not say how many hours or days a year the work is, and
 * most of these roles are contracts or part-time.
 */
const PERIODS_A_YEAR: Record<string, number> = { year: 1, month: 12 };

export type NoUsdReason = "no_salary" | "no_currency" | "no_period" | "hourly_or_daily" | "no_rate";

export interface SalaryInput {
  min: number | null;
  max: number | null;
  currency: string | null;
  period: string | null;
}

export interface UsdSalary {
  min: number | null;
  max: number | null;
  /** Why there is no US-dollar figure; null when there is one. */
  reason: NoUsdReason | null;
}

/** US dollars for one unit of the currency in a month ("2026-03"), or null when the table has no rate. */
export function usdPerUnit(currency: string, month: string, rates: RateTable = RATES): number | null {
  if (currency === "USD") return 1;
  return rates[month]?.[currency] ?? null;
}

/** The salary in US dollars a year, rounded to whole dollars. */
export function salaryInUsdAYear(salary: SalaryInput | null, month: string, rates: RateTable = RATES): UsdSalary {
  const none = (reason: NoUsdReason): UsdSalary => ({ min: null, max: null, reason });
  if (salary === null) return none("no_salary");
  if (salary.currency === null) return none("no_currency");
  if (salary.period === null) return none("no_period");
  const periods = PERIODS_A_YEAR[salary.period];
  if (periods === undefined) return none("hourly_or_daily");
  const rate = usdPerUnit(salary.currency, month, rates);
  if (rate === null) return none("no_rate");
  const convert = (amount: number | null) => (amount === null ? null : Math.round(amount * periods * rate));
  return { min: convert(salary.min), max: convert(salary.max), reason: null };
}
