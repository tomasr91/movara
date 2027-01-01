import { APP_ID, mine } from "./app-id";
import { IdbFs, PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { syncReference } from "@/db/reference/sync";
import * as schema from "@/db/schema";
import { demoBundle } from "./demo/bundle";

/**
 * Dezelfde database als op de server (Postgres), maar dan in de browser. De bestanden staan in IndexedDB.
 * Er mag maar één venster tegelijk mee werken; daar zorgt claim() voor.
 */
export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export let db: Db;
export let pg: PGlite;
export { schema };

/** Telt schrijfacties, zodat de back-up weet of er iets veranderd is. */
export const changes = { n: 0 };
const idb = (name: string) => `/pglite/${name}`, NAME = `${APP_ID}:database`;
const current = () => localStorage.getItem(NAME) ?? APP_ID;

const files = Object.entries(import.meta.glob("../drizzle/*.sql", { query: "?raw", import: "default", eager: true }) as Record<string, string>).sort(([a], [b]) => a.localeCompare(b));
/** Hoort bij een back-up: een oudere app mag een nieuwere stand niet overschrijven. */
export const SCHEMA = files.length;

/** Standaard schrijft PGlite na elke vraag alle bestanden weg, ook na alleen lezen. Dat is op een telefoon merkbaar traag. */
class Store extends IdbFs {
  dirty = true;
  async syncToFs(relaxed?: boolean) { if (!this.dirty) return; this.dirty = false; try { await super.syncToFs(relaxed); } catch (e) { this.dirty = true; throw e; } }
}
const WRITES = /\b(insert|update|delete|create|alter|drop|truncate)\b/i, text = new TextDecoder();

async function open() {
  const store = new Store(current());
  // De losse demo bewaart niets: alles staat in het geheugen en begint bij openen opnieuw.
  pg = await PGlite.create(import.meta.env.VITE_DEMO ? { fsBundle: await demoBundle() } : { fs: store });
  const raw = pg.execProtocolRawSync.bind(pg);
  let wrote = false;
  // P = voorbereide vraag, Q = losse vraag. Een commit telt mee: onderweg kan er al iets half zijn weggeschreven.
  pg.execProtocolRawSync = (m) => {
    if (m[0] === 0x50 || m[0] === 0x51) {
      const q = text.decode(m.subarray(0, 600));
      if (WRITES.test(q)) store.dirty = wrote = true;
      else if (/\bcommit\b/i.test(q) && wrote) { store.dirty = true; wrote = false; }
    }
    return raw(m);
  };
  // PGlite schrijft na een transactie pas weg bij de volgende vraag. Hier meteen, anders gaat het laatste verloren bij sluiten.
  const run = pg.transaction.bind(pg);
  pg.transaction = async (f) => { const r = await run(f); await pg.syncToFs(); return r; };
  await pg.exec("set time zone 'UTC'; create table if not exists web_meta (key text primary key, value text not null)");
  const done = Number(await getMeta("schema") ?? 0);
  for (let i = done; i < files.length; i++) await pg.transaction(async (tx) => { await tx.exec(files[i][1]); await tx.query("insert into web_meta values ('schema', $1) on conflict (key) do update set value = excluded.value", [String(i + 1)]); });
  db = drizzle({ client: pg, schema, logger: { logQuery: (q) => { if (/^\s*(insert|update|delete)/i.test(q)) changes.n++; } } });
  const version = `${files.length}:${__BUILD__}`;
  if ((await getMeta("bibliotheek")) !== version) { await syncReference(db); await setMeta("bibliotheek", version); }
  changes.n = 0;
}
/** Opent de database. Is hij beschadigd, dan begint een nieuwe en meldt dat, zodat de kopie teruggezet kan worden. */
export async function openDb(): Promise<{ fresh: boolean }> {
  if (import.meta.env.VITE_DEMO) { await open(); return { fresh: true }; }
  const names = (await indexedDB.databases?.().catch(() => []) ?? []).map((d) => d.name ?? ""), had = names.includes(idb(current()));
  // Een eerder beschadigde database is nu niet meer in gebruik.
  for (const n of names) if (n.startsWith(idb("")) && mine(n.slice(idb("").length)) && n !== idb(current())) indexedDB.deleteDatabase(n);
  try { await open(); return { fresh: !had }; }
  catch (e) {
    console.error("[db]", e);
    if (!had) throw e;
    localStorage.setItem(NAME, `${APP_ID}-${Date.now()}`);
    await open();
    return { fresh: true };
  }
}
export async function getMeta(key: string) { return (await pg.query<{ value: string }>("select value from web_meta where key = $1", [key])).rows[0]?.value ?? null; }
export async function setMeta(key: string, value: string | null) {
  if (value === null) await pg.query("delete from web_meta where key = $1", [key]);
  else await pg.query("insert into web_meta values ($1, $2) on conflict (key) do update set value = excluded.value", [key, value]);
}

/** Het laatst geopende venster krijgt de database. Een eerder venster sluit hem eerst netjes af. */
export async function claim(onLost: () => void) {
  if (!navigator.locks) return;
  const ch = new BroadcastChannel(APP_ID);
  let held = false;
  ch.onmessage = async (e) => { if (e.data !== "overnemen" || !held) return; held = false; onLost(); await pg?.close().catch(() => {}); release(); };
  let release = () => {};
  const until = new Promise<void>((r) => { release = r; });
  const take = (steal: boolean, signal?: AbortSignal) => new Promise<void>((ok, no) => {
    navigator.locks.request(`${APP_ID}-db`, steal ? { steal } : { signal }, () => { held = true; ok(); return until; }).catch((e: Error) => { if (held) { held = false; onLost(); } else no(e); });
  });
  ch.postMessage("overnemen");
  await take(false, AbortSignal.timeout(4000)).catch(() => take(true));
}
