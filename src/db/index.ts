import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Lazily-created pool: module import must never throw (builds and prerenders
 * run without a database). The first real query fails loudly if DATABASE_URL
 * is missing. Runtime uses the POOLED (-pooler) string on serverless;
 * migrations use the DIRECT string (see drizzle.config.ts).
 */
const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

function createPool(): Pool {
  if (!globalForDb.__arenaNextJsPostgresqlPool) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required");
    }
    globalForDb.__arenaNextJsPostgresqlPool = new Pool({ connectionString: databaseUrl });
  }
  return globalForDb.__arenaNextJsPostgresqlPool;
}

export const pool: Pool = new Proxy({} as Pool, {
  get: (_target, property) => {
    const live = createPool();
    const value = Reflect.get(live, property);
    // Bind methods so pg internals always see the real pool as `this`.
    return typeof value === "function" ? value.bind(live) : value;
  },
  set: (_target, property, value) => Reflect.set(createPool(), property, value),
});

// Self-hosted Postgres (same server via Docker Compose): a single long-lived
// pool is correct here.
export const db = drizzle(pool);
