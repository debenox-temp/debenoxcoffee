import { Pool, PoolClient, types } from "pg";
import { env } from "@/lib/env";

/**
 * Server-side PostgreSQL client for the Debenox Coffee storefront.
 *
 * Single source of truth for business data. Never imported from client
 * components — the database is only reachable from server components and route
 * handlers.
 */

// NUMERIC (OID 1700) is returned as a string by default; UGX amounts are
// whole-number scale, so parse to JS number for the mapped types.
types.setTypeParser(1700, (v: string) => Number(v));

declare global {
  // eslint-disable-next-line no-var
  var __debenoxPg: Pool | undefined;
}

const pool: Pool =
  globalThis.__debenoxPg ??
  new Pool({
    connectionString: env.databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__debenoxPg = pool;
}

export type Row = Record<string, unknown>;

export async function query<T extends Row = Row>(
  text: string,
  params?: unknown[],
): Promise<T[]> {
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export async function queryOne<T extends Row = Row>(
  text: string,
  params?: unknown[],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** Run `fn` inside a transaction, committing on success and rolling back on error. */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
