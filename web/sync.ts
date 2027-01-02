import { useSyncExternalStore } from "react";
import { canon, merge, type Doc, type Docs } from "@/lib/domain/merge";
import { easyHr, toActivity, toRest, type Obj } from "@/lib/domain/garmin-parse";
import { lastSeen, parseCommit, parseTest, REST_MS } from "@/lib/domain/commit-parse";
import { dayInZone, lastFetched } from "@/lib/domain/dates";
import { toLongNotes, toNotes } from "@/lib/domain/coach-notes";
import { toReportNotes, type ReportNote } from "@/lib/domain/report-notes";
import { toSessionTips, type SessionTip } from "@/lib/domain/session-brief";
import { shareWeights, toShare, toWeights, type ScaleDay, type ScaleShare } from "@/lib/domain/scale-parse";
import { importActivities, type IncomingActivity } from "@/server/activities";
import { loadContext, sourceId } from "@/server/context";
import { BRIEF, LONG, REPORT } from "@/server/queries";
import { rebuildRecords } from "@/server/records";
import { importSessions, importTests } from "@/server/strength-import";
import { stableId } from "@/lib/uuid";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { schema as s } from "@/db";
import { changes, db, getMeta, setMeta, SCHEMA } from "@/db";
import { APP_ID } from "./app-id";
import { folderOf, github, SyncError, type Repo } from "./github";
import { refresh } from "./router";
import { apply, dump, parseDump, photoData, photoIds, toHex, type Dump } from "./store";

/**
 * Bewaren in een privé-repo: data/movara.json met alles, fotos/ met de foto's en inbox/ met wat de repo zelf
 * bij Garmin ophaalde. De stand van de vorige keer staat in de database zelf, zodat een lege database nooit
 * als "alles verwijderd" gelezen kan worden.
 */
const FILE = "data/movara.json", K = { repo: `${APP_ID}:repo`, token: `${APP_ID}:sleutel`, at: `${APP_ID}:bewaard`, error: `${APP_ID}:bewaarfout`, fetched: `${APP_ID}:opgehaald` };
type Status = { repo: string | null; at: string | null; error: string | null; busy: boolean; /** Laatste keer dat de repo zelf bij Garmin en COMMIT keek, ook als er niets nieuws was. */ fetched: string | null };
let status: Status;
const subs = new Set<() => void>();
const load = (busy = false): Status => ({ repo: localStorage.getItem(K.token) ? localStorage.getItem(K.repo) : null, at: localStorage.getItem(K.at), error: localStorage.getItem(K.error), busy, fetched: localStorage.getItem(K.token) ? localStorage.getItem(K.fetched) : null });
const update = (busy = false) => { status = load(busy); subs.forEach((f) => f()); };
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => (status ??= load()));
const put = (k: string, v: string | null) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); };
const config = (): Repo | null => { const repo = localStorage.getItem(K.repo), token = localStorage.getItem(K.token); return repo && token ? { repo, token } : null; };
const enc = (d: Dump) => new TextEncoder().encode(JSON.stringify(d, null, 1)), dec = (b: Uint8Array) => parseDump(new TextDecoder().decode(b));

export async function connect(input: string, token: string) {
  const repo = input.trim().replace(/^https?:\/\/github\.com\//, "").replace(/(\.git)?\/?$/, "");
  if (!/^[\w-]+\/[\w.-]+(\/[\w-]+)?$/.test(repo)) throw new SyncError("Vul de repo in als naam/repo, bijvoorbeeld jouwnaam/movara-data. Delen jullie een repo, zet dan je eigen map erachter.");
  // De hoofdmap is van de eerste gebruiker. Zonder map zou een tweede variant die gegevens met de zijne samenvoegen.
  if (APP_ID !== "movara" && !folderOf(repo)) throw new SyncError("Zet achter de repo je eigen map, bijvoorbeeld jouwnaam/movara-data/anna.");
  await github({ repo, token: token.trim() }).check();
  // Een andere repo: eerst samenvoegen, alsof het de eerste keer is.
  if ((await getMeta("sync:repo")) !== repo) for (const k of ["sync:base", "sync:sha"]) await setMeta(k, null);
  await setMeta("sync:repo", repo);
  put(K.repo, repo); put(K.token, token.trim()); put(K.error, null); put(K.fetched, null); update();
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

type Inbox = { activities?: Obj[]; nights?: Obj[]; workouts?: Obj[]; strength?: Obj[]; weights?: Obj[]; /** Deelt iemand de weegschaal, dan staan in `weights` de metingen van iedereen. */ share?: ScaleShare; zones?: Obj[]; rest?: Obj; details?: Record<string, Parameters<typeof toActivity>[1]>; error?: string; at?: string };
const rows = (v: unknown) => (Array.isArray(v) ? (v as Obj[]).filter((x) => x && typeof x === "object") : []);
/** Per bron: wat er in de database komt, en de regel die bij Koppelingen staat. */
type Kind = "garmin" | "commit" | "health_connect";
const SOURCES: Record<Kind, (tx: never, ctx: Awaited<ReturnType<typeof loadContext>>, d: Inbox) => Promise<string>> = {
  async garmin(tx, ctx, d) {
    const easy = easyHr(rows(d.zones)), r = await importActivities(tx, ctx, "garmin", rows(d.activities).map((a) => toActivity(a, d.details?.[String(a.activityId)], easy)).filter((x): x is IncomingActivity => x !== null));
    // Wat je zelf invulde wint.
    for (const x of toRest(d.rest ?? {})) await (tx as typeof db).insert(s.recoveryLogs).values({ profileId: ctx.profileId, localDate: x.date, restingHr: x.restingHr }).onConflictDoUpdate({ target: [s.recoveryLogs.profileId, s.recoveryLogs.localDate], set: { restingHr: sql`coalesce(${s.recoveryLogs.restingHr}, excluded.resting_hr)` } });
    return `${r.added} nieuw, ${r.updated} bijgewerkt, ${r.duplicates} mogelijk dubbel`;
  },
  async commit(tx, ctx, d) {
    const all = rows(d.workouts).map(parseCommit), a = await importSessions(tx, ctx, "commit", all.flatMap((x) => (x.session ? [x.session] : []))), b = await importActivities(tx, ctx, "commit", all.flatMap((x) => x.cardio));
    const tests = await importTests(tx, ctx, rows(d.strength).map(parseTest).filter((x) => x !== null));
    return `${a.added + b.added} nieuw, ${a.updated + b.updated} bijgewerkt, ${a.duplicates + b.duplicates} mogelijk dubbel${tests ? `, ${tests} krachtmetingen` : ""}`;
  },
  // De weegschaal, via de hulpapp op de telefoon (android/). Wat je zelf invulde wint; wat daar nog bij ontbreekt komt erbij.
  async health_connect(tx, ctx, d) {
    const split = d.share && shareWeights(rows(d.weights), d.share), { days, seen, last } = toWeights(split ? split.mine : rows(d.weights), scaleRead), t = s.bodyWeights, by = (x: ScaleDay) => ({ fatPct: x.fatPct, leanKg: x.leanKg, boneKg: x.boneKg, waterKg: x.waterKg, bmrKcal: x.bmrKcal });
    // Kwam een meting van de ander hier eerder binnen, dan gaat die weer weg.
    for (const o of split?.theirs ?? []) await (tx as typeof db).delete(t).where(and(eq(t.profileId, ctx.profileId), eq(t.localDate, String(o.day)), eq(t.weightKg, o.kg as number)));
    for (const x of seen) await (tx as typeof db).update(t).set({ fatPct: sql`coalesce(${t.fatPct}, ${x.fatPct})`, leanKg: sql`coalesce(${t.leanKg}, ${x.leanKg})`, boneKg: sql`coalesce(${t.boneKg}, ${x.boneKg})`, waterKg: sql`coalesce(${t.waterKg}, ${x.waterKg})`, bmrKcal: sql`coalesce(${t.bmrKcal}, ${x.bmrKcal})` }).where(and(eq(t.profileId, ctx.profileId), eq(t.localDate, x.date)));
    for (const x of days) await (tx as typeof db).insert(s.bodyWeights).values({ id: stableId(`gewicht:${ctx.profileId}:${x.date}`), profileId: ctx.profileId, localDate: x.date, weightKg: x.kg, ...by(x) }).onConflictDoUpdate({ target: [s.bodyWeights.profileId, s.bodyWeights.localDate], set: { fatPct: sql`coalesce(${t.fatPct}, excluded.fat_pct)`, leanKg: sql`coalesce(${t.leanKg}, excluded.lean_kg)`, boneKg: sql`coalesce(${t.boneKg}, excluded.bone_kg)`, waterKg: sql`coalesce(${t.waterKg}, excluded.water_kg)`, bmrKcal: sql`coalesce(${t.bmrKcal}, excluded.bmr_kcal)` } });
    scaleRead = last;
    return `${days.length === 1 ? "1 dag" : `${days.length} dagen`} met een meting${split?.unsure ? `, ${split.unsure} niet zeker van wie` : ""}`;
  },
};
/** Tot welke meting de weegschaal al gelezen is. Binnen een transactie is getMeta niet te gebruiken, dus vooraf gelezen. */
const SCALE = "sync:weegschaal:tot", SHARED = "weegschaal-delen.json";
let scaleRead = 0;
/** Onthoudt per bron welk bestand al gelezen is. Een nieuwe naam laat iedereen het bestand één keer opnieuw lezen, zoals voor de krachtmetingen en de VO2 max. */
const READ = { garmin: "sync:garmin:4", commit: "sync:commit:3", health_connect: "sync:weegschaal:1" } as const;
const FILES = { garmin: "garmin.json", commit: "commit.json", health_connect: "weegschaal.json" } as const;
const ASK = "ophalen/verzoek.json", ASK_MS = 30 * 60_000, ASK_BUSY_MS = 10 * 60_000, BUSY = "sync:bezig";
/** Vraagt de repo om nieuwe gegevens, hooguit één keer per half uur over alle toestellen samen, en vaker als je bij de vorige keer nog aan het trainen kon zijn. Het schema van GitHub loopt vaak uren achter. */
async function askFetch(gh: ReturnType<typeof github>) {
  const busy = Number(await getMeta(BUSY)), fresh = (t: string | null | undefined) => !!t && Date.now() - Date.parse(t) < (Date.parse(t) < busy ? ASK_BUSY_MS : ASK_MS);
  if (fresh(await getMeta("sync:gevraagd")) || !(await gh.list("inbox")).length) return;
  const old = await gh.read(ASK), at = old && String((JSON.parse(new TextDecoder().decode(old.bytes)) as { at?: string }).at);
  if (fresh(at)) { await setMeta("sync:gevraagd", at!); return; }
  const now = new Date().toISOString();
  if (!(await gh.write(ASK, new TextEncoder().encode(JSON.stringify({ at: now })), old?.sha, "Ophalen gevraagd"))) return;
  await setMeta("sync:gevraagd", now);
  // Het ophalen duurt meestal minder dan een minuut.
  for (const s of [40, 80, 150]) setTimeout(() => { if (document.visibilityState === "visible" && navigator.onLine) void syncNow().catch(() => {}); }, s * 1000);
}
/** De bevindingen van de coach. Een nieuwe reeks vervangt de vorige. */
const NOTES = "sync:coach:5";
async function saveNotes(bytes: Uint8Array): Promise<boolean> {
  let n: ReturnType<typeof toNotes>, long: typeof n, tips: SessionTip[], points: ReportNote[];
  try { const raw = JSON.parse(new TextDecoder().decode(bytes)); n = toNotes(raw); long = toLongNotes(raw); tips = toSessionTips(raw); points = toReportNotes(raw); } catch { return false; }
  if (!n) return false;
  const { profileId } = await loadContext(false), t = s.coachInsights;
  await db.transaction(async (tx) => {
    await tx.delete(t).where(and(eq(t.profileId, profileId), eq(t.origin, "ai")));
    for (const [from, pre] of [[n, ""], [long, LONG]] as const) for (const [i, x] of (from?.items ?? []).entries()) await tx.insert(t).values({ id: stableId(`coach:${profileId}:${from!.on}:${pre}${x.key}`), profileId, key: pre + x.key, origin: "ai", tone: x.tone, priority: 100 - i, topic: pre + x.topic, title: x.title, observation: x.observation, evidence: x.bars, cause: x.now, confidence: "medium", confidenceReason: x.measure, nextStep: x.step, generatedOn: from!.on });
    for (const [i, x] of tips.entries()) await tx.insert(t).values({ id: stableId(`vooraf:${profileId}:${x.session}:${x.after}:${x.key}`), profileId, key: `${BRIEF}${x.session}:${x.key}`, origin: "ai", tone: "neutral", priority: 100 - i, topic: `${BRIEF}${x.session}`, title: x.title, observation: x.text, evidence: [], cause: "", confidence: "medium", confidenceReason: x.after, nextStep: "", generatedOn: n.on });
    for (const [i, x] of points.entries()) await tx.insert(t).values({ id: stableId(`verslag:${profileId}:${x.date}:${x.key}`), profileId, key: `${REPORT}${x.date}:${x.key}`, origin: "ai", tone: "neutral", priority: -i, topic: `${REPORT}${x.date}`, title: x.title, observation: x.text, evidence: [], cause: "", confidence: "medium", confidenceReason: x.kind, nextStep: "", generatedOn: n.on });
  });
  return true;
}
/**
 * Delen mensen één weegschaal, dan maakt het niet uit aan wie de hulpapp gekoppeld is: elke app leest de bestanden van iedereen en houdt
 * alleen de eigen metingen. Null als je de weegschaal niet deelt.
 */
async function sharedScale(gh: ReturnType<typeof github>, files: { name: string; sha: string }[]) {
  const file = files.find((f) => f.name === SHARED), cfg = config(), raw = file && cfg && (await gh.read(`inbox/${SHARED}`));
  if (!file || !cfg || !raw) return null;
  let share: ScaleShare | null = null;
  try { share = toShare(JSON.parse(new TextDecoder().decode(raw.bytes))); } catch { /* dan leest de app alleen het eigen bestand */ }
  if (!share) return null;
  const main = cfg.repo.split("/").slice(0, 2).join("/"), all = [{ gh, sha: files.find((f) => f.name === FILES.health_connect)?.sha }];
  for (const o of share.others) { const other = github({ ...cfg, repo: o.folder ? `${main}/${o.folder}` : main }); all.push({ gh: other, sha: (await other.list("inbox")).find((f) => f.name === FILES.health_connect)?.sha }); }
  const there = all.filter((x) => x.sha);
  if (!there.length) return null;
  return {
    sha: [file.sha, ...all.map((x) => x.sha ?? "")].join(":"),
    async read(): Promise<Inbox> {
      const found = await Promise.all(there.map(async (x) => { const f = await x.gh.read(`inbox/${FILES.health_connect}`); return f ? (JSON.parse(new TextDecoder().decode(f.bytes)) as Inbox) : {}; }));
      return { share, weights: found.flatMap((f) => rows(f.weights)), at: found.flatMap((f) => f.at ?? []).sort().at(-1) };
    },
  };
}
/** Wat de repo ophaalde bij Garmin en COMMIT. */
async function readInbox(gh: ReturnType<typeof github>) {
  const files = await gh.list("inbox"), scale = await sharedScale(gh, files), stamp = files.some((f) => f.name === "laatst.json") && (await gh.read("inbox/laatst.json"));
  let any = false;
  if (stamp) try { put(K.fetched, lastFetched(JSON.parse(new TextDecoder().decode(stamp.bytes)))); } catch { /* dan blijft de vorige staan */ }
  const notes = files.find((f) => f.name === "coach.json");
  if (notes && notes.sha !== (await getMeta(NOTES))) { const raw = await gh.read("inbox/coach.json"); if (raw) { any = (await saveNotes(raw.bytes)) || any; await setMeta(NOTES, notes.sha); } }
  for (const kind of ["garmin", "commit", "health_connect"] as const) {
    const name = FILES[kind], shared = kind === "health_connect" ? scale : null, file = shared ?? files.find((f) => f.name === name);
    if (!file || file.sha === (await getMeta(READ[kind]))) continue;
    const raw = shared ? null : await gh.read(`inbox/${name}`);
    if (!shared && !raw) continue;
    let d: Inbox;
    try { d = shared ? await shared.read() : JSON.parse(new TextDecoder().decode(raw!.bytes)); } catch (e) { if (e instanceof SyncError) throw e; continue; }
    const ctx = await loadContext(false), source = await sourceId(db as never, ctx.profileId, kind);
    if (kind === "health_connect") scaleRead = Number(await getMeta(shared ? `${SCALE}:samen` : SCALE));
    await db.transaction(async (tx) => {
      const lastResult = await SOURCES[kind](tx as never, ctx, d);
      await rebuildRecords(tx as never, ctx.profileId);
      await tx.update(s.activitySources).set(d.error ? { status: "error", lastError: d.error } : { status: "ok", lastError: null, lastSyncAt: new Date(d.at ?? Date.now()), lastResult }).where(eq(s.activitySources.id, source));
    });
    if (kind === "commit") await setMeta(BUSY, String(lastSeen(rows(d.workouts)) + REST_MS));
    if (kind === "health_connect") await setMeta(shared ? `${SCALE}:samen` : SCALE, String(scaleRead));
    await setMeta(READ[kind], file.sha);
    any = true;
  }
  return any;
}

/* ------------------------------------------------- Kopie op het toestel zelf */

const idb = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(`${APP_ID}-kopie`, 1); r.onupgradeneeded = () => { r.result.createObjectStore("k"); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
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
export async function sourceState(kind: Kind) {
  const c = await loadContext(false), [g] = await db.select().from(s.activitySources).where(and(eq(s.activitySources.profileId, c.profileId), eq(s.activitySources.kind, kind), isNotNull(s.activitySources.status)));
  return g ? { ...g, day: g.lastSyncAt && dayInZone(g.lastSyncAt, c.tz) } : null;
}

/** Opent de hulpapp voor de weegschaal met de repo en de sleutel. Het pakket staat erbij, dus een andere app krijgt dit niet. Null zonder gekoppelde repo. */
export const scaleLink = () => { const cfg = config(); return cfg && `intent://koppel?repo=${encodeURIComponent(cfg.repo)}&sleutel=${encodeURIComponent(cfg.token)}#Intent;scheme=movara-weegschaal;package=nl.movara.weegschaal;end`; };
/** Deelt deze app de repo met iemand anders, dan staat alles in een eigen map. */
export const sharedFolder = () => folderOf(config()?.repo ?? "");
/** De gekoppelde privé-repo, of null. */
export const repoClient = () => { const cfg = config(); return cfg && github(cfg); };
/** Wat er na het bewaren nog moet gebeuren als de app opent, zoals meldingen opnieuw aanmelden. */
export const onOpen: ((gh: ReturnType<typeof github>) => Promise<void>)[] = [];

/** Bij openen en terugkomen: ophalen, bewaren en de repo om nieuwe gegevens vragen. Tijdens gebruik: elke minuut als er iets veranderde. */
export function autoSync() {
  const quiet = () => syncNow().catch(() => {});
  const tick = async (always: boolean) => { await saveCopy().catch((e) => console.warn("[kopie]", e)); if (config() && navigator.onLine && (always || changes.n !== seen)) await quiet(); const cfg = config(); if (always && cfg && navigator.onLine) { for (const f of onOpen) await f(github(cfg)).catch(() => {}); await askFetch(github(cfg)).catch(() => {}); } };
  void tick(true);
  document.addEventListener("visibilitychange", () => void tick(document.visibilityState === "visible"));
  addEventListener("online", () => void tick(false));
  const t = setInterval(() => { if (document.visibilityState === "visible") void tick(false); }, 60_000);
  let last = changes.n;
  const c = setInterval(() => { if (changes.n !== last) { last = changes.n; void saveCopy().catch(() => {}); } }, 5000);
  return () => { clearInterval(t); clearInterval(c); };
}
