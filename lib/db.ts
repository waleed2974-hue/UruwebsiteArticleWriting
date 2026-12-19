import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: Db };

export const hasDb = () => Boolean(process.env.DATABASE_URL);

/** Created on first use so a build without DATABASE_URL still succeeds. */
export function db(): Db {
  if (!g.__db) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 });
    pool.on("error", (e) => console.error("Postgres pool error", e.message));
    g.__db = drizzle(pool, { schema });
  }
  return g.__db;
}
