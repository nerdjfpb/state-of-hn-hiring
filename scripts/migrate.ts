/**
 * Applies the SQL files in db/migrations in filename order.
 * Each file runs once, inside a transaction, and is recorded in schema_migrations.
 *
 *   pnpm db:migrate
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createPool } from "./lib/db";

const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");

async function main() {
  const pool = createPool();
  const client = await pool.connect();
  try {
    await client.query(`
      create table if not exists schema_migrations (
        name       text        primary key,
        applied_at timestamptz not null default now()
      )
    `);
    const { rows } = await client.query<{ name: string }>("select name from schema_migrations");
    const applied = new Set(rows.map((row) => row.name));

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    let count = 0;
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw new Error(`Migration ${file} failed and was rolled back: ${(error as Error).message}`);
      }
      console.log(`applied  ${file}`);
      count++;
    }
    console.log(count === 0 ? "Nothing to apply; the database is up to date." : `Applied ${count} migration(s).`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
