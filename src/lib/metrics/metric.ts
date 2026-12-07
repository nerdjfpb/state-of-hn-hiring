/**
 * Metrics: the data behind the charts.
 *
 * Each chart has one SQL file in db/metrics. `pnpm metrics` runs every file once
 * and saves the result as a JSON file in src/data/metrics. The site reads those
 * files, so a visitor looking at a chart never causes a database query.
 *
 * This file holds the parts with no database in them: reading the header of a
 * SQL file, checking a result, writing the JSON, and picking the rows a filter
 * asks for.
 */

/** The dashboard filters a metric can be cut by. Each one is a column of the same name in the rows. */
export const METRIC_FILTERS = ["role_family", "scope"] as const;
export type MetricFilter = (typeof METRIC_FILTERS)[number];

/**
 * How a metric's rows relate to time, which decides what the time-range filter does:
 *   month, quarter  one row per month or quarter; the range filter drops rows outside it
 *   period          the rows are worked out once for each range ("all", "2026", "last_6"); the filter picks one
 *   none            one fixed result
 */
export const METRIC_TIMES = ["month", "quarter", "period", "none"] as const;
export type MetricTime = (typeof METRIC_TIMES)[number];

export type Cell = string | number | boolean | null | string[];

export interface MetricDefinition {
  id: string; // the file name without .sql
  title: string;
  section: string;
  about: string; // how to read the chart, shown beside it
  filters: MetricFilter[];
  time: MetricTime;
  sql: string; // the query as written, shown by "View SQL"
}

export interface Metric extends MetricDefinition {
  columns: string[];
  rows: Cell[][]; // one array per row, in the order of `columns`
}

/** src/data/metrics/index.json: what the site needs to know before it opens a metric file. */
export interface MetricIndex {
  posts_ingested_at: string;
  /** Every monthly thread in the data. A thread is complete once it is 14 days old. */
  months: { month: string; complete: boolean; hours_open: number }[];
  /** The time ranges of the ranking charts, as first and last month. */
  periods: { period: string; first_month: string; last_month: string }[];
  metrics: (Omit<MetricDefinition, "sql"> & { columns: string[]; rows: number })[];
}

const HEADER_LINE = /^--\s*(\w+):\s*(.*)$/;
const HEADER_KEYS = ["title", "section", "about", "filters", "time"] as const;
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Reads one db/metrics file: "-- key: value" lines at the top, then one query.
 * Throws with the file's id when something is missing, so a typo is caught before any query runs.
 */
export function parseMetricSql(id: string, text: string): MetricDefinition {
  const fail = (problem: string): never => {
    throw new Error(`db/metrics/${id}.sql: ${problem}`);
  };
  if (!ID_PATTERN.test(id)) fail("the file name must be lower-case words joined by hyphens.");

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const header = new Map<string, string>();
  let index = 0;
  for (; index < lines.length; index++) {
    const match = HEADER_LINE.exec(lines[index]);
    if (!match) break;
    const [, key, value] = match;
    if (!(HEADER_KEYS as readonly string[]).includes(key)) fail(`unknown header "${key}". Use ${HEADER_KEYS.join(", ")}.`);
    if (header.has(key)) fail(`the header "${key}" is given twice.`);
    header.set(key, value.trim());
  }
  for (const key of HEADER_KEYS) if (!header.get(key)) fail(`the header "-- ${key}:" is missing or empty.`);

  const filterText = header.get("filters")!;
  const filters = filterText === "none" ? [] : filterText.split(",").map((name) => name.trim());
  for (const name of filters) {
    if (!(METRIC_FILTERS as readonly string[]).includes(name)) fail(`unknown filter "${name}". Use ${METRIC_FILTERS.join(", ")} or none.`);
  }
  const time = header.get("time")!;
  if (!(METRIC_TIMES as readonly string[]).includes(time)) fail(`unknown time "${time}". Use ${METRIC_TIMES.join(", ")}.`);

  const sql = lines.slice(index).join("\n").trim();
  if (!/^(select|with)\b/i.test(sql)) fail("the query must start with select or with: a metric only reads.");
  if (sql.replace(/;\s*$/, "").includes(";")) fail("the file must hold exactly one query.");

  return {
    id,
    title: header.get("title")!,
    section: header.get("section")!,
    about: header.get("about")!,
    filters: filters as MetricFilter[],
    time: time as MetricTime,
    sql,
  };
}

/** What is wrong with a result, as a list of sentences. An empty list means the result can be saved. */
export function checkMetric(definition: MetricDefinition, columns: string[], rows: Cell[][]): string[] {
  const problems: string[] = [];
  if (rows.length === 0) problems.push("the query returned no rows.");
  const repeated = columns.find((name, position) => columns.indexOf(name) !== position);
  if (repeated) problems.push(`the column "${repeated}" appears twice; give each column its own name.`);
  for (const filter of definition.filters) {
    if (!columns.includes(filter)) problems.push(`the header lists the filter "${filter}", but the result has no such column.`);
  }
  if (definition.time !== "none" && !columns.includes(definition.time)) {
    problems.push(`the header says time is "${definition.time}", but the result has no "${definition.time}" column.`);
  }
  const bad = rows.findIndex((row) => row.some((cell) => typeof cell === "number" && !Number.isFinite(cell)));
  if (bad !== -1) problems.push(`row ${bad + 1} holds a number that is not finite.`);
  return problems;
}

/**
 * The JSON text of a metric file. Each data row is on its own line, so when the
 * data changes a git diff shows the rows that changed and nothing else.
 */
export function formatMetric(metric: Metric): string {
  const { rows, sql, ...head } = metric;
  const headText = JSON.stringify(head, null, 2).replace(/\n}$/, "");
  const rowText = rows.map((row) => `    ${JSON.stringify(row)}`).join(",\n");
  return `${headText},\n  "rows": [\n${rowText}\n  ],\n  "sql": ${JSON.stringify(sql)}\n}\n`;
}

/** The rows of a metric as objects, one key per column. */
export function metricRows(metric: Pick<Metric, "columns" | "rows">): Record<string, Cell>[] {
  return metric.rows.map((row) => Object.fromEntries(metric.columns.map((name, position) => [name, row[position]])));
}

export interface MetricSelection {
  role_family?: string; // "all" when left out
  scope?: string; // "all" when left out
  period?: string; // for metrics whose time is "period"; "all" when left out
}

/**
 * The rows for one setting of the filter bar. A filter the metric does not
 * support is ignored, so one selection can be passed to every chart.
 */
export function sliceMetric(metric: Pick<Metric, "columns" | "rows" | "filters" | "time">, selection: MetricSelection = {}): Record<string, Cell>[] {
  const wanted: [string, string][] = metric.filters.map((filter) => [filter, selection[filter] ?? "all"]);
  if (metric.time === "period") wanted.push(["period", selection.period ?? "all"]);
  return metricRows(metric).filter((row) => wanted.every(([column, value]) => row[column] === value));
}
