/**
 * Runs the chart queries and saves each result as a JSON file.
 *
 *   pnpm metrics                       every query in db/metrics
 *   pnpm metrics --only top-cities     one query, while it is being written
 *
 * One SQL file in db/metrics is one chart. Its result goes to
 * src/data/metrics/<name>.json, with the query text beside the rows. The site
 * reads those files and never asks the database for a chart, so the number of
 * visitors has no effect on database use. Run this again after new posts have
 * been ingested and normalised.
 *
 * src/data/metrics/index.json lists the metrics, the months and the time ranges.
 * A run on unchanged data writes the same bytes, so git shows no change.
 *
 * Needs DATABASE_URL. It only reads from the database.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { checkMetric, formatMetric, parseMetricSql, type Cell, type Metric, type MetricDefinition } from "../src/lib/metrics/metric";
import { createPool } from "./lib/db";

const SQL_DIR = path.join("db", "metrics");
const OUT_DIR = path.join("src", "data", "metrics");
const INDEX_FILE = "index.json";

/** Postgres type numbers the driver returns as text or as objects. */
const TYPE = { int8: 20, numeric: 1700, date: 1082, timestamp: 1114, timestamptz: 1184, interval: 1186 };

interface Field {
  name: string;
  dataTypeID: number;
}

/** Turns one value from the driver into a JSON value, or throws when the query should have formatted it. */
function toCell(value: unknown, field: Field, id: string): Cell {
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (field.dataTypeID === TYPE.int8 || field.dataTypeID === TYPE.numeric) return Number(value);
  if ([TYPE.date, TYPE.timestamp, TYPE.timestamptz, TYPE.interval].includes(field.dataTypeID)) {
    throw new Error(`db/metrics/${id}.sql: the column "${field.name}" is a date or time. Turn it into text in the query, for example to_char(month, 'YYYY-MM').`);
  }
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return value as string[];
  throw new Error(`db/metrics/${id}.sql: the column "${field.name}" has a type that cannot be saved as JSON.`);
}

function writeIfChanged(file: string, text: string): boolean {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return false;
  writeFileSync(file, text);
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  const onlyIndex = args.indexOf("--only");
  const only = onlyIndex === -1 ? null : args[onlyIndex + 1];
  const unknown = args.filter((arg, position) => arg !== "--only" && position !== onlyIndex + 1);
  if (unknown.length > 0 || (onlyIndex !== -1 && !only)) throw new Error("Use: pnpm metrics [--only <name>]");

  // Read and check every file first, so a broken header stops the run before any query.
  const definitions: MetricDefinition[] = readdirSync(SQL_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => parseMetricSql(file.slice(0, -4), readFileSync(path.join(SQL_DIR, file), "utf8")));
  const selected = only ? definitions.filter((definition) => definition.id === only) : definitions;
  if (selected.length === 0) throw new Error(`No db/metrics/${only}.sql. The names are: ${definitions.map((definition) => definition.id).join(", ")}.`);

  mkdirSync(OUT_DIR, { recursive: true });
  const pool = createPool();
  let changed = 0;
  try {
    console.log("metric                           rows      KB    time  file");
    for (const definition of selected) {
      const started = Date.now();
      const result = await pool.query({ text: definition.sql, rowMode: "array" });
      const fields = result.fields as Field[];
      const columns = fields.map((field) => field.name);
      const rows = (result.rows as unknown[][]).map((row) => row.map((value, position) => toCell(value, fields[position], definition.id)));
      const problems = checkMetric(definition, columns, rows);
      if (problems.length > 0) throw new Error(`db/metrics/${definition.id}.sql: ${problems.join(" ")}`);

      const metric: Metric = { ...definition, columns, rows };
      const text = formatMetric(metric);
      const wrote = writeIfChanged(path.join(OUT_DIR, `${definition.id}.json`), text);
      if (wrote) changed++;
      console.log(
        `${definition.id.padEnd(31)}  ${String(rows.length).padStart(6)}  ${(Buffer.byteLength(text) / 1024).toFixed(0).padStart(6)}  ${`${((Date.now() - started) / 1000).toFixed(1)}s`.padStart(6)}  ${wrote ? "written" : "unchanged"}`,
      );
    }

    // A JSON file whose query has been removed would stay on the site for ever.
    for (const file of readdirSync(OUT_DIR)) {
      if (file === INDEX_FILE || !file.endsWith(".json")) continue;
      if (!definitions.some((definition) => `${definition.id}.json` === file)) {
        rmSync(path.join(OUT_DIR, file));
        console.log(`removed ${file}: db/metrics has no query of that name.`);
        changed++;
      }
    }

    // The index: what the dashboard needs to know before it opens a metric file.
    const months = await pool.query<{ month: string; complete: boolean; hours_open: number }>(
      `select to_char(month, 'YYYY-MM') as month, complete, round(extract(epoch from open_for) / 3600)::int as hours_open
         from thread_months order by 1`,
    );
    const periods = await pool.query<{ period: string; first_month: string; last_month: string }>(
      `select period, to_char(first_month, 'YYYY-MM') as first_month, to_char(last_month, 'YYYY-MM') as last_month
         from metric_periods order by first_month, period`,
    );
    const asOf = await pool.query<{ as_of: string }>(
      `select to_char(max(last_seen_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as as_of from raw_posts`,
    );
    const metrics = definitions
      .filter((definition) => existsSync(path.join(OUT_DIR, `${definition.id}.json`)))
      .map((definition) => {
        const saved = JSON.parse(readFileSync(path.join(OUT_DIR, `${definition.id}.json`), "utf8")) as Metric;
        return { id: saved.id, title: saved.title, section: saved.section, about: saved.about, filters: saved.filters, time: saved.time, columns: saved.columns, rows: saved.rows.length };
      });
    const index = { posts_ingested_at: asOf.rows[0].as_of, months: months.rows, periods: periods.rows, metrics };
    if (writeIfChanged(path.join(OUT_DIR, INDEX_FILE), `${JSON.stringify(index, null, 2)}\n`)) changed++;

    const totalBytes = readdirSync(OUT_DIR).reduce((sum, file) => sum + readFileSync(path.join(OUT_DIR, file)).length, 0);
    console.log(`\n${selected.length} queries run, ${changed} file(s) changed. ${OUT_DIR} holds ${metrics.length} metrics, ${(totalBytes / 1024 / 1024).toFixed(1)} MB in all.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
