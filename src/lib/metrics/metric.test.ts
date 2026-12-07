/**
 * Tests for the metric files: the header of a SQL file, the checks on a result,
 * the JSON that is saved, and picking rows for a filter. No database is used.
 *
 *   pnpm test
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { checkMetric, formatMetric, metricRows, parseMetricSql, sliceMetric, type Metric } from "./metric";

const SQL_DIR = path.join(process.cwd(), "db", "metrics");
const OUT_DIR = path.join(process.cwd(), "src", "data", "metrics");

const FILE = `-- title: Job posts per month
-- section: Market overview
-- about: The size of each monthly thread.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM') as month, role_family, scope, count(*) as roles
from role_facts -- one row per role
group by 1, 2, 3;
`;

function metric(overrides: Partial<Metric> = {}): Metric {
  return {
    ...parseMetricSql("job-posts", FILE),
    columns: ["month", "role_family", "scope", "roles"],
    rows: [
      ["2026-01", "all", "all", 10],
      ["2026-01", "backend", "all", 4],
      ["2026-01", "backend", "remote_worldwide", 1],
      ["2026-02", "all", "all", 12],
    ],
    ...overrides,
  };
}

test("a metric file is read into its header and its query", () => {
  const definition = parseMetricSql("job-posts", FILE);
  assert.equal(definition.title, "Job posts per month");
  assert.equal(definition.section, "Market overview");
  assert.deepEqual(definition.filters, ["role_family", "scope"]);
  assert.equal(definition.time, "month");
  assert.ok(definition.sql.startsWith("select to_char"));
  assert.ok(definition.sql.includes("-- one row per role"), "a comment inside the query stays part of it");
});

test("filters: none means the metric cannot be cut by a filter", () => {
  assert.deepEqual(parseMetricSql("job-posts", FILE.replace("role_family, scope", "none")).filters, []);
});

test("a metric file with a mistake in it is refused, and the message names the file", () => {
  const broken: [string, string, RegExp][] = [
    ["a missing header", FILE.replace("-- about: The size of each monthly thread.\n", ""), /"-- about:" is missing/],
    ["an unknown header", FILE.replace("-- time: month", "-- time: month\n-- colour: red"), /unknown header "colour"/],
    ["an unknown filter", FILE.replace("role_family, scope", "role_family, seniority"), /unknown filter "seniority"/],
    ["an unknown time", FILE.replace("-- time: month", "-- time: week"), /unknown time "week"/],
    ["a query that writes", FILE.replace("select to_char", "delete from posts; select to_char"), /must start with select or with/],
    ["two queries", FILE.replace("group by 1, 2, 3;", "group by 1, 2, 3; select 1;"), /exactly one query/],
  ];
  for (const [name, text, message] of broken) {
    assert.throws(() => parseMetricSql("job-posts", text), message, name);
    assert.throws(() => parseMetricSql("job-posts", text), /db\/metrics\/job-posts\.sql/, name);
  }
  assert.throws(() => parseMetricSql("Job_Posts", FILE), /lower-case words joined by hyphens/);
});

test("a result is checked against what the header promises", () => {
  const definition = parseMetricSql("job-posts", FILE);
  assert.deepEqual(checkMetric(definition, ["month", "role_family", "scope", "roles"], [["2026-01", "all", "all", 1]]), []);
  assert.match(checkMetric(definition, ["month", "role_family", "roles"], [["2026-01", "all", 1]]).join(" "), /filter "scope"/);
  assert.match(checkMetric(definition, ["role_family", "scope", "roles"], [["all", "all", 1]]).join(" "), /no "month" column/);
  assert.match(checkMetric(definition, ["month", "role_family", "scope", "roles"], []).join(" "), /no rows/);
  assert.match(checkMetric(definition, ["month", "role_family", "scope", "scope"], [["2026-01", "all", "all", "all"]]).join(" "), /appears twice/);
  assert.match(checkMetric(definition, ["month", "role_family", "scope", "roles"], [["2026-01", "all", "all", Number.NaN]]).join(" "), /not finite/);
});

test("the saved JSON reads back as the same metric, with one data row per line", () => {
  const saved = formatMetric(metric());
  assert.deepEqual(JSON.parse(saved), metric());
  assert.equal(saved.split("\n").filter((line) => line.startsWith("    [")).length, 4);
  assert.ok(saved.endsWith("}\n"));
});

test("rows come back as objects, and a filter picks its rows", () => {
  assert.deepEqual(metricRows(metric())[1], { month: "2026-01", role_family: "backend", scope: "all", roles: 4 });
  assert.deepEqual(sliceMetric(metric()).map((row) => row.roles), [10, 12], "no selection means all roles and all scopes");
  assert.deepEqual(sliceMetric(metric(), { role_family: "backend" }).map((row) => row.roles), [4]);
  assert.deepEqual(sliceMetric(metric(), { role_family: "backend", scope: "remote_worldwide" }).map((row) => row.roles), [1]);
  assert.deepEqual(sliceMetric(metric(), { role_family: "design" }), [], "a group with no roles has no row: read it as zero");
});

test("a filter the metric does not support is ignored, and a period metric picks one period", () => {
  const byPeriod = metric({
    filters: ["role_family"],
    time: "period",
    columns: ["period", "role_family", "roles"],
    rows: [
      ["all", "all", 30],
      ["last_6", "all", 9],
      ["last_6", "backend", 3],
    ],
  });
  assert.deepEqual(sliceMetric(byPeriod, { scope: "remote_worldwide" }).map((row) => row.roles), [30]);
  assert.deepEqual(sliceMetric(byPeriod, { period: "last_6", role_family: "backend" }).map((row) => row.roles), [3]);
});

test("every query in db/metrics has a valid header", () => {
  const files = readdirSync(SQL_DIR).filter((file) => file.endsWith(".sql"));
  assert.ok(files.length > 0);
  for (const file of files) parseMetricSql(file.slice(0, -4), readFileSync(path.join(SQL_DIR, file), "utf8"));
});

test("every saved metric file holds the query that is in db/metrics today", () => {
  // Fails when a query was edited and `pnpm metrics` was not run again: the site would show old numbers under new SQL.
  for (const file of readdirSync(SQL_DIR).filter((name) => name.endsWith(".sql"))) {
    const id = file.slice(0, -4);
    const definition = parseMetricSql(id, readFileSync(path.join(SQL_DIR, file), "utf8"));
    const savedFile = path.join(OUT_DIR, `${id}.json`);
    assert.ok(existsSync(savedFile), `${id}: run pnpm metrics to create src/data/metrics/${id}.json`);
    const saved = JSON.parse(readFileSync(savedFile, "utf8")) as Metric;
    assert.equal(saved.sql, definition.sql, `${id}: the query changed since the file was saved; run pnpm metrics`);
    assert.deepEqual(checkMetric(definition, saved.columns, saved.rows), [], id);
  }
  const index = JSON.parse(readFileSync(path.join(OUT_DIR, "index.json"), "utf8")) as { metrics: { id: string; rows: number }[] };
  for (const entry of index.metrics) {
    const saved = JSON.parse(readFileSync(path.join(OUT_DIR, `${entry.id}.json`), "utf8")) as Metric;
    assert.equal(entry.rows, saved.rows.length, `${entry.id}: the index and the file disagree on the number of rows`);
  }
});

test("the sliced totals of the saved files agree with each other", () => {
  const load = (id: string) => JSON.parse(readFileSync(path.join(OUT_DIR, `${id}.json`), "utf8")) as Metric;
  const volume = sliceMetric(load("monthly-volume"));
  const jobPosts = volume.reduce((sum, row) => sum + (row.job_posts as number), 0);
  const roles = volume.reduce((sum, row) => sum + (row.roles as number), 0);
  // Two charts built by different queries must count the same roles.
  assert.equal(sliceMetric(load("seniority")).reduce((sum, row) => sum + (row.roles as number), 0), roles);
  assert.equal(sliceMetric(load("ai-tool-use")).reduce((sum, row) => sum + (row.job_posts as number), 0), jobPosts);
  // Every job post has one industry, so the industries of a period add up to its job posts.
  assert.equal(sliceMetric(load("industry")).reduce((sum, row) => sum + (row.job_posts as number), 0), jobPosts);
  // The fun facts are counted from the tables, not from the view the other charts use: they must still find the same job posts and roles.
  assert.equal(sliceMetric(load("how-to-apply")).reduce((sum, row) => sum + (row.job_posts as number), 0), jobPosts);
  assert.equal(sliceMetric(load("post-length")).reduce((sum, row) => sum + (row.job_posts as number), 0), jobPosts);
  assert.equal(sliceMetric(load("experience-asked")).reduce((sum, row) => sum + (row.roles as number), 0), roles);
  for (const row of sliceMetric(load("post-words"))) assert.equal(row.of_job_posts, jobPosts, `post-words: ${row.word}`);
  // The filter groups are parts of the whole: the scopes of a month add up to its roles.
  const scopes = metricRows(load("monthly-volume")).filter((row) => row.role_family === "all" && row.scope !== "all");
  assert.equal(scopes.reduce((sum, row) => sum + (row.roles as number), 0), roles);
});
