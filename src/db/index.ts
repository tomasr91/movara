import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Eén pool per proces, ook bij hot reload tijdens ontwikkeling.
const globalForDb = globalThis as unknown as { movaraPool?: Pool };

function createPool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL ontbreekt. Zie .env.example.");
  return new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 10_000 });
}
export const pool = globalForDb.movaraPool ?? createPool();
globalForDb.movaraPool = pool;

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
