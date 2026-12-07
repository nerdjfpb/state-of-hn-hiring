/**
 * Small helpers between the saved metric files and the charts: read a cell,
 * pick the rows for the active filters, and say which filters a chart ignores.
 * The year-against-year sums are in years.ts.
 */
import { metricIndex, metrics, type MetricId } from "../metrics/files";
import { sliceMetric, type Cell } from "../metrics/metric";
import { monthsIn, type Filters } from "./filters";

export type Row = Record<string, Cell>;

/** A cell as a number; a missing cell counts as zero. */
export const num = (cell: Cell | undefined): number => (typeof cell === "number" ? cell : 0);
export const numOrNull = (cell: Cell | undefined): number | null => (typeof cell === "number" ? cell : null);
export const text = (cell: Cell | undefined): string => (typeof cell === "string" ? cell : "");

/** "2026-11" is in quarter "2026-Q4". */
export const quarterOf = (month: string) => `${month.slice(0, 4)}-Q${Math.ceil(Number(month.slice(5)) / 3)}`;

/**
 * The rows of a metric for the active filters. For a metric with one row per
 * month or quarter, rows outside the chosen time range are left out.
 */
export function rowsFor(id: MetricId, filters: Filters): Row[] {
  const metric = metrics[id];
  const rows = sliceMetric(metric, filters);
  if (metric.time === "month") {
    const months = new Set(monthsIn(filters.period, metricIndex));
    return rows.filter((row) => months.has(text(row.month)));
  }
  if (metric.time === "quarter") {
    const quarters = new Set(monthsIn(filters.period, metricIndex).map(quarterOf));
    return rows.filter((row) => quarters.has(text(row.quarter)));
  }
  return rows;
}

/**
 * A sentence for a chart that cannot follow every active filter, so nobody
 * reads "all roles" as "backend roles".
 */
export function filterNote(id: MetricId, filters: Filters, options: { roleFamilyIsShown?: boolean; scopeIsShown?: boolean } = {}): string | undefined {
  const metric = metrics[id];
  const ignored: string[] = [];
  if (filters.role_family !== "all" && !metric.filters.includes("role_family") && !options.roleFamilyIsShown) ignored.push("role");
  if (filters.scope !== "all" && !metric.filters.includes("scope") && !options.scopeIsShown) ignored.push("work mode");
  if (filters.period !== "all" && metric.time === "none") ignored.push("time range");
  if (ignored.length === 0) return undefined;
  return `This chart does not follow the ${ignored.join(" and ")} filter${ignored.length > 1 ? "s" : ""}: the data is not cut that way.`;
}
