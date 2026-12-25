import { Client } from "pg";

/** Leegt de testdatabase. Weigert elke database zonder "test" in de naam. */
async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/test/.test(new URL(url).pathname)) throw new Error("Dit is geen testdatabase.");
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query("drop schema if exists drizzle cascade; drop schema public cascade; create schema public;");
  await c.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
