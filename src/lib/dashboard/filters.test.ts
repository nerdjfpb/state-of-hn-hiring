import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { ROLE_FAMILIES } from "../extraction/schema";
import { metricIndex, metrics } from "../metrics/files";
import { rowsFor } from "./data";
import { DEFAULT_FILTERS, describeFilters, filterSegments, monthsIn, OVERVIEW, parseFilterSegments, periodOptions, ROLE_FAMILY_LABELS, SCOPE_LABELS, SCOPES, sectionHref, SECTIONS, type Filters } from "./filters";

test("filters with nothing chosen have the shortest path", () => {
  assert.deepEqual(filterSegments(DEFAULT_FILTERS), []);
  assert.equal(sectionHref("tech"), "/tech");
});

test("the overview with no filter is the first page; with a filter it has its own path", () => {
  assert.equal(sectionHref("overview"), "/");
  assert.equal(sectionHref("overview", { role_family: "backend", scope: "all", period: "all" }), "/overview/backend");
  assert.equal(sectionHref("overview", { role_family: "all", scope: "remote_worldwide", period: "all" }), "/overview/all/remote-worldwide");
});

test("the tabs stand in the order of the story", () => {
  // The user's order (2026-12-07). The Companies tab comes after these; tally/frame.tsx adds it.
  assert.deepEqual(
    [OVERVIEW, ...SECTIONS].map((section) => section.label),
    ["Overview", "Market", "AI", "Technology", "Pay", "Remote", "Levels and industry", "Year over year"],
  );
});

test("every page compares whole years, so none takes a time range", () => {
  for (const section of [OVERVIEW, ...SECTIONS]) assert.equal(section.usesPeriod, false, section.id);
  assert.equal(describeFilters(DEFAULT_FILTERS), "All roles");
  assert.equal(describeFilters({ role_family: "backend", scope: "remote_worldwide", period: "all" }), "Backend roles, remote, worldwide");
});

test("a filter in the middle keeps the 'all' before it and drops the 'all' after it", () => {
  assert.equal(sectionHref("tech", { role_family: "backend", scope: "all", period: "all" }), "/tech/backend");
  assert.equal(sectionHref("tech", { role_family: "all", scope: "remote_worldwide", period: "all" }), "/tech/all/remote-worldwide");
  assert.equal(sectionHref("tech", { role_family: "backend", scope: "all", period: "last_6" }), "/tech/backend/all/last-6");
});

test("every combination of filters goes to a path and comes back the same", () => {
  let count = 0;
  for (const role_family of ["all", ...ROLE_FAMILIES]) {
    for (const scope of ["all", ...SCOPES]) {
      for (const period of periodOptions(metricIndex)) {
        const filters: Filters = { role_family, scope, period };
        assert.deepEqual(parseFilterSegments(filterSegments(filters), metricIndex), filters);
        count++;
      }
    }
  }
  assert.equal(count, 15 * 6 * metricIndex.periods.length);
});

test("a path that is not the one path of a combination is not found", () => {
  const parse = (path: string) => parseFilterSegments(path.split("/").filter(Boolean), metricIndex);
  assert.equal(parse("backend/all"), null, "a trailing 'all' would be a second address for the same page");
  assert.equal(parse("backend/all/all"), null);
  assert.equal(parse("all"), null);
  assert.equal(parse("plumber"), null, "an unknown role");
  assert.equal(parse("backend/remote-everywhere"), null, "an unknown work mode");
  assert.equal(parse("backend/all/last-3"), null, "a time range the data does not have");
  assert.equal(parse("backend/all/last-6/extra"), null);
  assert.equal(parse("Backend"), null, "paths are lower case");
  assert.equal(parse("remote_worldwide"), null);
  assert.deepEqual(parseFilterSegments(undefined, metricIndex), DEFAULT_FILTERS);
});

test("every role and work mode has a label", () => {
  for (const value of ["all", ...ROLE_FAMILIES]) assert.ok(ROLE_FAMILY_LABELS[value], value);
  for (const value of ["all", ...SCOPES]) assert.ok(SCOPE_LABELS[value], value);
});

test("the time ranges list all months first and cover real months", () => {
  const options = periodOptions(metricIndex);
  assert.equal(options[0], "all");
  for (const period of options) assert.ok(monthsIn(period, metricIndex).length > 0, period);
  assert.equal(monthsIn("all", metricIndex).length, metricIndex.months.length);
});

test("src/lib/metrics/files.ts lists exactly the queries in db/metrics", () => {
  const onDisk = readdirSync("db/metrics")
    .filter((name) => name.endsWith(".sql"))
    .map((name) => name.replace(/\.sql$/, ""))
    .sort();
  assert.deepEqual(Object.keys(metrics).sort(), onDisk);
  assert.deepEqual(metricIndex.metrics.map((entry) => entry.id).sort(), onDisk);
  for (const [id, metric] of Object.entries(metrics)) assert.equal(metric.id, id);
});

test("the rows a page reads agree with each other", () => {
  const sum = (rows: Record<string, unknown>[], column: string) => rows.reduce((total, row) => total + Number(row[column] ?? 0), 0);
  const volume = rowsFor("monthly-volume", DEFAULT_FILTERS);
  assert.equal(volume.length, metricIndex.months.length, "one row per month with no filter");
  // The same roles counted two ways: by month, and by AI signal.
  assert.equal(sum(volume, "roles"), sum(rowsFor("ai-signal", DEFAULT_FILTERS), "roles"));
  // A filter cuts the rows down, and a time range cuts them down again.
  const backend = rowsFor("monthly-volume", { ...DEFAULT_FILTERS, role_family: "backend" });
  const backendLate = rowsFor("monthly-volume", { role_family: "backend", scope: "all", period: "last_6" });
  assert.ok(sum(backend, "roles") < sum(volume, "roles"));
  assert.ok(backendLate.length <= 6 && sum(backendLate, "roles") < sum(backend, "roles"));
});

test("the Remote page takes no work mode, so its address never carries one", () => {
  assert.equal(sectionHref("work", { role_family: "backend", scope: "remote_worldwide", period: "all" }), "/work/backend");
  assert.equal(sectionHref("work", { role_family: "all", scope: "onsite_or_hybrid", period: "all" }), "/work");
  // Every other page keeps it.
  assert.equal(sectionHref("pay", { role_family: "backend", scope: "remote_worldwide", period: "all" }), "/pay/backend/remote-worldwide");
});
