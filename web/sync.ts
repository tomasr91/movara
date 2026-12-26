import { useSyncExternalStore } from "react";
import { canon, merge, type Doc, type Docs } from "@/lib/domain/merge";
import { toActivity, toSleep, type Obj } from "@/lib/domain/garmin-parse";
import { parseCommit, parseTest } from "@/lib/domain/commit-parse";
import { dayInZone } from "@/lib/domain/dates";
import { importActivities, type IncomingActivity } from "@/server/activities";
import { loadContext, sourceId } from "@/server/context";
import { rebuildRecords } from "@/server/records";
import { importSessions, importTests } from "@/server/strength-import";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { schema as s } from "@/db";
import { changes, db, getMeta, setMeta, SCHEMA } from "./db";
import { github, SyncError, type Repo } from "./github";
import { refresh } from "./router";
import { apply, dump, parseDump, photoData, photoIds, toHex, type Dump } from "./store";

/**
 * Bewaren in een privé-repo: data/movara.json met alles, fotos/ met de foto's en inbox/ met wat de repo zelf
 * bij Garmin ophaalde. De stand van de vorige keer staat in de database zelf, zodat een lege database nooit
 * als "alles verwijderd" gelezen kan worden.
 */
const FILE = "data/movara.json", K = { repo: "movara:repo", token: "movara:sleutel", at: "movara:bewaard", error: "movara:bewaarfout" };
export type Status = { repo: string | null; at: string | null; error: string | null; busy: boolean };
let status: Status;
const subs = new Set<() => void>();
const load = (busy = false): Status => ({ repo: localStorage.getItem(K.token) ? localStorage.getItem(K.repo) : null, at: localStorage.getItem(K.at), error: localStorage.getItem(K.error), busy });
const update = (busy = false) => { status = load(busy); subs.forEach((f) => f()); };
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => (status ??= load()));
const put = (k: string, v: string | null) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); };
const config = (): Repo | null => { const repo = localStorage.getItem(K.repo), token = localStorage.getItem(K.token); return repo && token ? { repo, token } : null; };
const enc = (d: Dump) => new TextEncoder().encode(JSON.stringify(d, null, 1)), dec = (b: Uint8Array) => parseDump(new TextDecoder().decode(b));

export async function connect(input: string, token: string) {
  const repo = input.trim().replace(/^https?:\/\/github\.com\//, "").replace(/(\.git)?\/?$/, "");
  if (!/^[\w-]+\/[\w.-]+$/.test(repo)) throw new SyncError("Vul de repo in als naam/repo, bijvoorbeeld jouwnaam/movara-data.");
  await github({ repo, token: token.trim() }).check();
  // Een andere repo: eerst samenvoegen, alsof het de eerste keer is.
  if ((await getMeta("sync:repo")) !== repo) for (const k of ["sync:base", "sync:sha"]) await setMeta(k, null);
  await setMeta("sync:repo", repo);
  put(K.repo, repo); put(K.token, token.trim()); put(K.error, null); update();
}
export function disconnect() { put(K.token, null); put(K.error, null); update(); }

let running: Promise<void> | null = null, seen = -1;
export const syncNow = () => (running ??= run().finally(() => { running = null; }));

async function run() {
  const cfg = config();
  if (!cfg) return;
  update(true);
  try { await round(github(cfg)); put(K.at, new Date().toISOString()); put(K.error, null); }
  catch (e) { if (!(e instanceof SyncError)) console.error("[bewaren]", e); const m = e instanceof Error && e.message ? e.message : "Bewaren is niet gelukt."; put(K.error, m); throw new SyncError(m); }
  finally { update(); }
}
async function round(gh: ReturnType<typeof github>) {
  let changed = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    const remote = await gh.read(FILE);
    if (remote && remote.sha !== (await getMeta("sync:sha"))) {
      const base = await getMeta("sync:base"), theirs = dec(remote.bytes), todo = merge(base ? (JSON.parse(base) as Docs) : null, (await dump()).docs, theirs.docs);
      if (Object.keys(todo.put).length || todo.del.length) {
        const photos: Record<string, string> = {};
        for (const id of photoIds(todo.put)) { const f = (await photoData(id)) ?? (await gh.read(`fotos/${id}`))?.bytes; if (f) photos[id] = toHex(f); else delete todo.put[`progress_photos/${id}`]; }
        await apply(todo, photos); changed = true;
      }
      await setMeta("sync:base", JSON.stringify(theirs.docs)); await setMeta("sync:sha", remote.sha);
    }
    if (await readInbox(gh)) changed = true;
    const mark = changes.n, mine = await dump(), base = await getMeta("sync:base");
    await syncPhotos(gh, mine.docs, base ? (JSON.parse(base) as Docs) : {});
    if (remote && base && canon(JSON.parse(base)) === canon(mine.docs) && dec(remote.bytes).schema === SCHEMA) { seen = mark; break; }
    const sha = await gh.write(FILE, enc(mine), remote?.sha, `Movara, ${new Date().toISOString().slice(0, 16)}Z`);
    if (sha) { await setMeta("sync:base", JSON.stringify(mine.docs)); await setMeta("sync:sha", sha); seen = mark; break; }
    if (attempt === 2) throw new SyncError("De repo veranderde tijdens het bewaren. Probeer het zo opnieuw.");
  }
  if (changed) refresh();
}
async function syncPhotos(gh: ReturnType<typeof github>, mine: Docs, base: Docs) {
  const want = photoIds(mine), had = photoIds(base);
  if (!want.length && !had.length) return;
  const there = new Map((await gh.list("fotos")).map((f) => [f.name, f.sha]));
  for (const id of want) if (!there.has(id)) { const b = await photoData(id); if (b) await gh.write(`fotos/${id}`, b, undefined, "Foto bewaard"); }
  for (const id of had) if (!want.includes(id) && there.has(id)) await gh.remove(`fotos/${id}`, there.get(id)!, "Foto verwijderd");
}

type Inbox = { activities?: Obj[]; nights?: Obj[]; workouts?: Obj[]; strength?: Obj[]; error?: string; at?: string };
const rows = (v: unknown) => (Array.isArray(v) ? (v as Obj[]).filter((x) => x && typeof x === "object") : []);
/** Per bron: wat er in de database komt, en de regel die bij Integraties staat. */
const SOURCES: Record<"garmin" | "commit", (tx: never, ctx: Awaited<ReturnType<typeof loadContext>>, d: Inbox) => Promise<string>> = {
  async garmin(tx, ctx, d) {
    const nights = rows(d.nights).map(toSleep).filter((x) => x !== null), r = await importActivities(tx, ctx, "garmin", rows(d.activities).map(toActivity).filter((x): x is IncomingActivity => x !== null));
    if (nights.length) await (tx as typeof db).insert(s.sleepRecords).values(nights.map((x) => ({ profileId: ctx.profileId, localDate: x.date, minutes: x.minutes }))).onConflictDoNothing();
    return `${r.added} nieuw, ${r.updated} bijgewerkt, ${r.duplicates} mogelijk dubbel, ${nights.length} nachten slaap`;
  },
  async commit(tx, ctx, d) {
    const all = rows(d.workouts).map(parseCommit), a = await importSessions(tx, ctx, "commit", all.flatMap((x) => (x.session ? [x.session] : []))), b = await importActivities(tx, ctx, "commit", all.flatMap((x) => x.cardio));
    const tests = await importTests(tx, ctx, rows(d.strength).map(parseTest).filter((x) => x !== null));
    return `${a.added + b.added} nieuw, ${a.updated + b.updated} bijgewerkt, ${a.duplicates + b.duplicates} mogelijk dubbel${tests ? `, ${tests} krachtmetingen` : ""}`;
  },
};
/** Onthoudt per bron welk bestand al gelezen is. Een nieuwe naam laat iedereen het bestand één keer opnieuw lezen, zoals voor de krachtmetingen. */
const READ = { garmin: "sync:garmin", commit: "sync:commit:2" } as const;
/** Wat de repo 's nachts ophaalde bij Garmin en COMMIT. */
async function readInbox(gh: ReturnType<typeof github>) {
  const files = await gh.list("inbox");
  let any = false;
  for (const kind of ["garmin", "commit"] as const) {
    const name = `${kind}.json`, file = files.find((f) => f.name === name);
    if (!file || file.sha === (await getMeta(READ[kind]))) continue;
    const raw = await gh.read(`inbox/${name}`);
    if (!raw) continue;
    let d: Inbox;
    try { d = JSON.parse(new TextDecoder().decode(raw.bytes)); } catch { continue; }
    const ctx = await loadContext(false), source = await sourceId(db as never, ctx.profileId, kind);
    await db.transaction(async (tx) => {
      const lastResult = await SOURCES[kind](tx as never, ctx, d);
      await rebuildRecords(tx as never, ctx.profileId);
      await tx.update(s.activitySources).set(d.error ? { status: "error", lastError: d.error } : { status: "ok", lastError: null, lastSyncAt: new Date(d.at ?? Date.now()), lastResult }).where(eq(s.activitySources.id, source));
    });
    await setMeta(READ[kind], file.sha);
    any = true;
  }
  return any;
}

/* ------------------------------------------------- Kopie op het toestel zelf */

const idb = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("movara-kopie", 1); r.onupgradeneeded = () => { r.result.createObjectStore("k"); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function copy<T>(mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await idb();
  try { return await new Promise<T>((ok, no) => { const t = d.transaction("k", mode), r = f(t.objectStore("k")); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); }); } finally { d.close(); }
}
let copied = 0;
async function saveCopy() { const n = changes.n; if (n === copied) return; const d = await fullBackup(); await copy("readwrite", (o) => o.put(d, "stand")); copied = n; }
/** Zet de kopie terug als de database onleesbaar was. */
export async function restoreCopy(): Promise<boolean> {
  const t = (await copy("readonly", (o) => o.get("stand")).catch(() => null)) as string | null;
  if (!t) return false;
  await restore(t); return true;
}

/* --------------------------------------------------------- Back-upbestand */

export async function fullBackup(): Promise<string> {
  const d = await dump(), photos: Record<string, string> = {};
  for (const id of photoIds(d.docs)) { const b = await photoData(id); if (b) photos[id] = toHex(b); }
  return JSON.stringify({ ...d, savedAt: new Date().toISOString(), photos });
}
/** Voegt een back-up samen met wat er staat. Er wordt niets verwijderd. */
export async function restore(text: string): Promise<{ n: number; skipped: number }> {
  const d = parseDump(text) as Dump & { photos?: Record<string, string> }, now = (await dump()).docs, todo = merge(null, now, d.docs);
  for (const id of photoIds(todo.put)) if (!d.photos?.[id]) delete todo.put[`progress_photos/${id}`];
  // Heeft dit toestel een nieuwere versie, dan blijft die staan.
  for (const [k, r] of Object.entries(todo.put)) { const a = Date.parse(String((now[k]?.row as Doc)?.updated_at)), b = Date.parse(String((r.row as Doc).updated_at)); if (a > b && !k.startsWith("user_")) delete todo.put[k]; }
  const skipped = await apply(todo, d.photos ?? {});
  return { n: Object.keys(todo.put).length - skipped.length, skipped: skipped.length };
}

/** Staat er iets van de gebruiker zelf in? */
export async function hasData() {
  const c = await loadContext(false), [r] = await db.select({ n: sql<number>`(select count(*) from activities where profile_id = ${c.profileId}) + (select count(*) from meal_entries where profile_id = ${c.profileId}) + (select count(*) from body_weights where profile_id = ${c.profileId}) + (select count(*) from workout_plans where profile_id = ${c.profileId})` }).from(s.muscleGroups).limit(1);
  return Number(r?.n) > 0;
}
export async function sourceState(kind: "garmin" | "commit") {
  const c = await loadContext(false), [g] = await db.select().from(s.activitySources).where(and(eq(s.activitySources.profileId, c.profileId), eq(s.activitySources.kind, kind), isNotNull(s.activitySources.status)));
  return g ? { ...g, day: g.lastSyncAt && dayInZone(g.lastSyncAt, c.tz) } : null;
}

/** Bij openen en terugkomen: ophalen en bewaren. Tijdens gebruik: elke minuut als er iets veranderde. */
export function autoSync() {
  const quiet = () => syncNow().catch(() => {});
  const tick = async (always: boolean) => { await saveCopy().catch((e) => console.warn("[kopie]", e)); if (config() && navigator.onLine && (always || changes.n !== seen)) await quiet(); };
  void tick(true);
  document.addEventListener("visibilitychange", () => void tick(document.visibilityState === "visible"));
  addEventListener("online", () => void tick(false));
  const t = setInterval(() => { if (document.visibilityState === "visible") void tick(false); }, 60_000);
  let last = changes.n;
  const c = setInterval(() => { if (changes.n !== last) { last = changes.n; void saveCopy().catch(() => {}); } }, 5000);
  return () => { clearInterval(t); clearInterval(c); };
}
