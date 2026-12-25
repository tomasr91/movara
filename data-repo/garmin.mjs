// Haalt je eigen activiteiten en slaap op bij Garmin en zet ze klaar voor Movara. Draait 's nachts via GitHub Actions.
import { mkdir, writeFile } from "node:fs/promises";

const KEY = process.env.GARMIN_PERSONAL_API_KEY?.trim(), DAYS = Math.min(1825, Math.max(1, Number(process.env.DAGEN) || 30));
const BASE = process.env.GARMIN_PERSONAL_API_BASE_URL || "https://personal.connectapi.garmin.com";
if (!KEY) { console.log("Geen GARMIN_PERSONAL_API_KEY ingesteld, niets te doen."); process.exit(0); }

const day = (ago) => new Date(Date.now() - ago * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
async function request(path, init) {
  const r = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(30_000) });
  if (r.ok) return r.text();
  throw new Error([401, 403].includes(r.status) ? "Garmin weigert de sleutel. Maak een nieuwe aan in Garmin Connect." : `Garmin gaf foutcode ${r.status}.`);
}
const list = (x) => (Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x).find(Array.isArray) ?? [] : []);

const out = { at: new Date().toISOString(), activities: [], nights: [] };
try {
  const token = (await request("/personalapitoken-service/personal-api/personal-api-key/token", { method: "POST", headers: { Accept: "*/*", Authorization: `ApiKey ${KEY}` } })).trim();
  const get = async (path) => { const t = await request(path, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } }); return list(t ? JSON.parse(t) : null); };
  for (let start = 0; start < 2000; start += 100) {
    const page = await get(`/activitylist-service/activities/search/activities?start=${start}&limit=100&startDate=${day(DAYS)}&endDate=${day(0)}`);
    out.activities.push(...page);
    if (page.length < 100) break;
  }
  out.nights = await get(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${day(Math.min(DAYS, 27))}&endDate=${day(0)}`);
} catch (e) {
  out.error = /^Garmin /.test(e.message) ? e.message : "Garmin is niet bereikbaar. Morgen probeert de repo het opnieuw.";
}
await mkdir("inbox", { recursive: true });
await writeFile("inbox/garmin.json", JSON.stringify(out, null, 1));
console.log(out.error ?? `${out.activities.length} activiteiten en ${out.nights.length} nachten opgehaald.`);
