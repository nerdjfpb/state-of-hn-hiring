/**
 * Normalisation: fills the cleaned tables (posts, roles, role_locations) from
 * the raw model answers in the extractions table.
 *
 *   pnpm normalize              reads, applies the rules and prints the report; writes nothing
 *   pnpm normalize --review     the same, with the long lists to check by eye (merged companies, spellings)
 *   pnpm normalize --write      empties the three tables and fills them again, in one transaction
 *
 * It calls no API, so it costs nothing and can run as often as the rules change.
 * Every run rebuilds all rows from the raw answers: the tables can never hold a
 * mix of old and new rules.
 *
 * For each post the newest valid answer is used. The rules themselves are in
 * src/lib/normalize: company.ts, technology.ts, location.ts, salary.ts, post.ts.
 *
 * Needs DATABASE_URL. New months of posts need new exchange rates first: pnpm fx:fetch.
 */
import { postExtractionSchema } from "../src/lib/extraction/schema";
import { groupCompanies } from "../src/lib/normalize/company";
import { normalizePost, type NormalizedPost, type PostRow, type PostSource, type RoleLocationRow, type RoleRow } from "../src/lib/normalize/post";
import { canonicalTechnology, isVagueTechnology, pickSpellings } from "../src/lib/normalize/technology";
import { chunk } from "./lib/backfill";
import { createPool } from "./lib/db";

const FLAGS = new Set(["--write", "--review"]);
const ROWS_PER_INSERT = 1000;

interface ExtractionRow {
  hn_comment_id: string;
  model: string;
  effort: string;
  prompt_version: string;
  schema_version: string;
  extracted_text_hash: string;
  output: unknown;
  thread_month: string;
  text_hash: string;
  author: string;
}

const whole = (value: number) => value.toLocaleString("en-US");
const share = (part: number, total: number) => (total === 0 ? "0%" : `${((part / total) * 100).toFixed(1)}%`);

function countBy<T>(items: T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

/** Column names of a table's rows, taken from the first row. Every row object has the same keys. */
function insertSql(table: string, rows: object[]): string {
  const columns = Object.keys(rows[0]).join(", ");
  return `insert into ${table} (${columns}) select ${columns} from jsonb_populate_recordset(null::${table}, $1::jsonb)`;
}

async function main() {
  const flags = new Set(process.argv.slice(2));
  for (const flag of flags) if (!FLAGS.has(flag)) throw new Error(`Unknown option ${flag}. See the top of scripts/normalize.ts.`);
  const write = flags.has("--write");
  const review = flags.has("--review");

  const pool = createPool();
  try {
    // The newest valid answer of each post that is still in its thread.
    const { rows } = await pool.query<ExtractionRow>(
      `select distinct on (e.hn_comment_id)
              e.hn_comment_id, e.model, e.effort, e.prompt_version, e.schema_version, e.extracted_text_hash, e.output,
              to_char(r.thread_month, 'YYYY-MM-DD') as thread_month, r.text_hash, r.author
         from extractions e join raw_posts r using (hn_comment_id)
        where e.status = 'ok' and not r.is_deleted
        order by e.hn_comment_id, e.finished_at desc`,
    );
    const { rows: totals } = await pool.query<{ posts: number }>("select count(*)::int as posts from raw_posts where not is_deleted");

    // 1. Check every answer against the schema again. An answer saved under an older schema may no longer fit.
    const sources: PostSource[] = [];
    const authors = new Map<number, string>();
    const rejected: string[] = [];
    let stale = 0;
    for (const row of rows) {
      const parsed = postExtractionSchema.safeParse(row.output);
      if (!parsed.success) {
        rejected.push(row.hn_comment_id);
        continue;
      }
      if (row.text_hash !== row.extracted_text_hash) stale++;
      authors.set(Number(row.hn_comment_id), row.author);
      sources.push({
        id: Number(row.hn_comment_id),
        threadMonth: row.thread_month,
        extraction: parsed.data,
        model: row.model,
        effort: row.effort,
        promptVersion: row.prompt_version,
        schemaVersion: row.schema_version,
        extractedTextHash: row.extracted_text_hash,
      });
    }

    // 2. The two rules that need every post at once.
    const companies = groupCompanies(
      sources.map((source) => ({
        id: source.id,
        name: source.extraction.company.name,
        url: source.extraction.company.url,
        author: authors.get(source.id)!,
        month: source.threadMonth.slice(0, 7),
      })),
    );
    const rawTechnologies = sources.flatMap((source) => [
      ...source.extraction.company_stack,
      ...source.extraction.roles.flatMap((role) => [...role.stack_required, ...role.stack_nice_to_have]),
    ]);
    const afterAliases = rawTechnologies.map(canonicalTechnology).filter((name) => name !== "");
    const spellings = pickSpellings(countBy(afterAliases.filter((name) => !isVagueTechnology(name)), (name) => name));

    // 3. One post in, its rows out.
    const results: NormalizedPost[] = sources.map((source) => normalizePost(source, { company: companies.byPost.get(source.id)!, spellings }));
    const posts: PostRow[] = results.map((result) => result.post);
    const roles: RoleRow[] = results.flatMap((result) => result.roles);
    const locations: RoleLocationRow[] = results.flatMap((result) => result.locations);

    // 4. The report.
    const jobPosts = posts.filter((post) => post.is_job_post);
    const named = posts.filter((post) => post.company_name_raw !== null);
    const withKey = posts.filter((post) => post.company_key !== null);
    const cleanTechnologyNames = new Set(posts.flatMap((post) => post.technologies));
    const vagueMentions = afterAliases.filter(isVagueTechnology).length;
    const withSalary = roles.filter((role) => role.salary_min !== null || role.salary_max !== null);
    const withUsd = withSalary.filter((role) => role.salary_min_usd !== null || role.salary_max_usd !== null);
    const noUsd = countBy(results.flatMap((result) => result.salariesWithoutUsd), (reason) => reason);
    const usdValues = withUsd.map((role) => role.salary_max_usd ?? role.salary_min_usd!).sort((a, b) => a - b);

    console.log("Posts");
    console.log(`  in the threads                 ${whole(totals[0].posts)}`);
    console.log(`  with a valid answer            ${whole(sources.length)}${rejected.length ? `; ${rejected.length} no longer fit the schema: ${rejected.slice(0, 10).join(", ")}` : ""}`);
    console.log(`  no valid answer yet            ${whole(totals[0].posts - rows.length)}`);
    console.log(`  text changed since the answer  ${whole(stale)}`);
    console.log(`  job posts                      ${whole(jobPosts.length)}; other comments ${whole(posts.length - jobPosts.length)}`);
    console.log("Roles");
    console.log(`  rows                           ${whole(roles.length)}; ${whole(results.reduce((sum, result) => sum + result.duplicateRoles, 0))} repeats merged in ${whole(results.filter((result) => result.duplicateRoles > 0).length)} posts`);
    console.log(`  location rows                  ${whole(locations.length)}; ${whole(new Set(locations.map((row) => row.city).filter(Boolean)).size)} cities`);
    console.log("Companies");
    console.log(`  posts with a name              ${whole(named.length)}; ${whole(new Set(named.map((post) => post.company_name_raw)).size)} spellings`);
    console.log(`  companies after merging        ${whole(new Set(withKey.map((post) => post.company_key)).size)}; ${whole(companies.merged.length)} of them had more than one spelling`);
    console.log(`  placeholder names (no key)     ${whole(named.length - withKey.length)} posts`);
    console.log(`  one name, several companies    ${whole(companies.sameNameSplit.length)} names`);
    console.log(`  with the company's own site    ${whole(posts.filter((post) => post.company_domain !== null).length)} posts`);
    console.log("Technologies");
    console.log(`  mentions                       ${whole(rawTechnologies.length)}; ${whole(new Set(rawTechnologies).size)} names as returned`);
    console.log(`  names after cleaning           ${whole(cleanTechnologyNames.size)}; ${whole(spellings.size)} spellings merged into another; ${whole(vagueMentions)} vague mentions dropped`);
    console.log("Salaries");
    console.log(`  roles with a salary            ${whole(withSalary.length)} of ${whole(roles.length)} (${share(withSalary.length, roles.length)})`);
    console.log(`  with US dollars a year         ${whole(withUsd.length)} (${share(withUsd.length, withSalary.length)} of those)`);
    console.log(`  without, by reason             ${[...noUsd.entries()].map(([reason, count]) => `${reason} ${count}`).join(", ") || "none"}`);
    if (usdValues.length > 0) {
      const at = (fraction: number) => usdValues[Math.min(usdValues.length - 1, Math.floor(usdValues.length * fraction))];
      console.log(`  top of range, US dollars       lowest ${whole(usdValues[0])}, median ${whole(at(0.5))}, highest ${whole(usdValues[usdValues.length - 1])}`);
    }

    if (review) {
      const line = (items: string[]) => items.join(" | ") || "none";
      console.log(`\nCompanies with more than one spelling (${companies.merged.length}):`);
      console.log(line(companies.merged.map((group) => `${group.name} ← ${group.spellings.filter((spelling) => spelling !== group.name).join(", ")}`)));
      console.log(`\nOne site, names kept apart (${companies.sameSiteKeptApart.length}). A job board in this list belongs in SHARED_HOSTS:`);
      console.log(line(companies.sameSiteKeptApart.map((entry) => `${entry.domain}: ${entry.names.join(", ")}`)));
      console.log(`\nOne name, kept as several companies (${companies.sameNameSplit.length}): different sites, posted by different accounts:`);
      console.log(line(companies.sameNameSplit.map((entry) => `${entry.name}: ${entry.companies.map((sites) => sites.join(" + ")).join("  vs  ")}`)));
      console.log(`\nTechnology spellings merged (${spellings.size}):`);
      console.log(line([...spellings.entries()].sort().map(([from, to]) => `${from} → ${to}`)));
    }

    if (!write) {
      console.log("\nNothing was written. Add --write to fill the tables.");
      return;
    }

    // 5. Empty and fill, in one transaction: a reader sees the old rows or the new ones, never half of each.
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("delete from posts"); // roles and role_locations go with it (on delete cascade)
      for (const [table, tableRows] of [["posts", posts], ["roles", roles], ["role_locations", locations]] as const) {
        for (const group of chunk<object>(tableRows, ROWS_PER_INSERT)) await client.query(insertSql(table, group), [JSON.stringify(group)]);
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw new Error(`Nothing was changed: the write failed and was rolled back. ${(error as Error).message}`);
    } finally {
      client.release();
    }
    console.log(`\nWrote ${whole(posts.length)} posts, ${whole(roles.length)} roles and ${whole(locations.length)} locations.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
