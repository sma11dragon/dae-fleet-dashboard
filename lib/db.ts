import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL environment variable is not set");

  return new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}

// Lazily create the pool on first use so importing this module never
// requires DATABASE_URL (e.g. during `next build` page-data collection).
let cachedPool: Pool | undefined;

function getPool(): Pool {
  if (cachedPool) return cachedPool;
  // Reuse pool across hot-reloads in dev
  cachedPool = globalThis._pgPool ?? createPool();
  if (process.env.NODE_ENV !== "production") globalThis._pgPool = cachedPool;
  return cachedPool;
}

// Proxy keeps `import pool from "@/lib/db"` working unchanged; the real
// Pool is only created when a property (e.g. .query) is first accessed.
const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const real = getPool() as unknown as Record<PropertyKey, unknown>;
    const value = real[prop];
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export default pool;

export async function query<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await getPool().query(sql, params);
  return result.rows as T[];
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}
