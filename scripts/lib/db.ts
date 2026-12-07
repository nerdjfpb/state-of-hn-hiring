import { Pool } from "@neondatabase/serverless";

/**
 * Connection pool for scripts. Uses the direct (non-pooled) connection string,
 * which supports multi-statement migrations and long transactions.
 */
export function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local.");
  }
  return new Pool({ connectionString });
}
