import "server-only";
import { toActivity, toSleep, type Obj } from "@/lib/domain/garmin-parse";
import { eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { addDays } from "@/lib/domain/dates";
import { importActivities, type IncomingActivity } from "../activities";
import { sourceId, type Ctx } from "../context";
import { rebuildRecords } from "../records";

/**
 * Garmin Connect Personal API: alleen lezen, voor je eigen account.
 * Adressen en authenticatie volgen Garmins officiële Python-client
 * (github.com/garmin/connect-personal-api-python). De veldnamen van de
 * antwoorden zijn daar niet beschreven, daarom lezen we ze tolerant.
 */
const BASE = process.env.GARMIN_PERSONAL_API_BASE_URL?.replace(/\/$/, "") || "https://personal.connectapi.garmin.com";
export const garminConfigured = () => !!process.env.GARMIN_PERSONAL_API_KEY;

let cached: { token: string; exp: number } | null = null;
class GarminError extends Error {}

async function request(path: string, init: RequestInit) {
  const res = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (res.ok) return res;
  throw new GarminError(res.status === 401 || res.status === 403 ? "Garmin weigert de sleutel. Maak een nieuwe aan in Garmin Connect." : res.status === 429 ? "Garmin vraagt om even te wachten. Probeer het later opnieuw." : `Garmin gaf foutcode ${res.status}.`);
}
async function token() {
  if (cached && cached.exp - Date.now() / 1000 > 3600) return cached.token;
  const res = await request("/personalapitoken-service/personal-api/personal-api-key/token", { method: "POST", headers: { Accept: "*/*", Authorization: `ApiKey ${process.env.GARMIN_PERSONAL_API_KEY!.trim()}` } });
  const jwt = (await res.text()).trim();
  let exp: number;
  try { exp = Number(JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).exp); } catch { throw new GarminError("Garmin gaf een onverwacht antwoord bij het inloggen."); }
  cached = { token: jwt, exp };
  return jwt;
}
async function get(path: string): Promise<unknown> {
  const res = await request(path, { headers: { Accept: "application/json", Authorization: `Bearer ${await token()}` } });
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const asList = (x: unknown): Obj[] => (Array.isArray(x) ? x : x && typeof x === "object" ? (Object.values(x as Obj).find(Array.isArray) as Obj[] | undefined) ?? [] : []) as Obj[];

export async function syncGarmin(ctx: Ctx, days = 30) {
  if (ctx.isDemo) throw new GarminError("In de demo is synchroniseren uitgeschakeld.");
  if (!garminConfigured()) throw new GarminError("Er is nog geen Garmin-sleutel ingesteld.");
  const source = await sourceId(db, ctx.profileId, "garmin");
  const mark = (v: Partial<typeof s.activitySources.$inferInsert>) => db.update(s.activitySources).set(v).where(eq(s.activitySources.id, source));
  await mark({ status: "syncing" });
  try {
    const from = addDays(ctx.today, -days), items: IncomingActivity[] = [];
    for (let start = 0; start < 1000; start += 100) {
      const page = asList(await get(`/activitylist-service/activities/search/activities?start=${start}&limit=100&startDate=${from}&endDate=${ctx.today}`));
      items.push(...page.map(toActivity).filter((x): x is IncomingActivity => x !== null));
      if (page.length < 100) break;
    }
    const nights = asList(await get(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${addDays(ctx.today, -Math.min(days, 27))}&endDate=${ctx.today}`)).map(toSleep).filter((x) => x !== null);
    const sum = await db.transaction(async (tx) => {
      const r = await importActivities(tx, ctx, "garmin", items);
      // Een zelf ingevulde nacht wint van de meting.
      if (nights.length) await tx.insert(s.sleepRecords).values(nights.map((x) => ({ profileId: ctx.profileId, localDate: x.date, minutes: x.minutes }))).onConflictDoNothing();
      await rebuildRecords(tx, ctx.profileId);
      return r;
    });
    const text = `${sum.added} nieuw, ${sum.updated} bijgewerkt, ${sum.duplicates} mogelijk dubbel, ${nights.length} nachten slaap`;
    await mark({ status: "ok", lastSyncAt: sql`now()` as never, lastResult: text, lastError: null });
    return text;
  } catch (e) {
    const msg = e instanceof GarminError ? e.message : "Garmin is niet bereikbaar. Probeer het later opnieuw.";
    if (!(e instanceof GarminError)) console.error("[garmin]", e);
    await mark({ status: "error", lastError: msg });
    throw new GarminError(msg);
  }
}
