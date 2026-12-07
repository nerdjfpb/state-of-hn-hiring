import assert from "node:assert/strict";
import { test } from "node:test";
import { metricIndex } from "../metrics/files";
import { activityStrips, postingGroups, repeatCompanies } from "./companies";
import { num, text } from "./data";

test("the groups of how often a company posts add up to every company", () => {
  const posting = postingGroups();
  assert.equal(posting.groups.reduce((all, group) => all + group.companies, 0), posting.companies);
  assert.equal(posting.companies - posting.once, repeatCompanies().length);
  assert.equal(posting.groups[0].companies, posting.once);
  assert.equal(posting.groups[posting.groups.length - 1].companies, posting.often);
});

test("the activity strip of a company has one mark for each month, and as many filled as its active months", () => {
  const months = metricIndex.months.map((entry) => entry.month);
  const strips = activityStrips(months);
  for (const row of repeatCompanies()) {
    const strip = strips.get(text(row.company_key));
    assert.ok(strip, `no strip for ${text(row.company_key)}`);
    assert.equal(strip.length, months.length);
    assert.equal([...strip].filter((mark) => mark === "1").length, num(row.months_active), text(row.company_key));
    // The first and the last filled mark are the first and the last month of the summary row.
    assert.equal(months[strip.indexOf("1")], text(row.first_month));
    assert.equal(months[strip.lastIndexOf("1")], text(row.last_month));
  }
});
