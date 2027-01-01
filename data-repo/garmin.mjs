// Haalt je eigen activiteiten op bij Garmin en zet ze klaar voor Movara. Draait via GitHub Actions.
import { bewaar, vorige } from "./bewaar.mjs";
import { readFit, unzip } from "./fit.mjs";

const KEY = process.env.GARMIN_PERSONAL_API_KEY?.trim(), DAYS = Math.min(1825, Math.max(1, Number(process.env.DAGEN) || 365));
const BASE = process.env.GARMIN_PERSONAL_API_BASE_URL || "https://personal.connectapi.garmin.com";
if (!KEY) { console.log("Geen GARMIN_PERSONAL_API_KEY ingesteld, niets te doen."); process.exit(0); }

const day = (ago) => new Date(Date.now() - ago * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
async function request(path, init, bytes = false) {
  const r = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(30_000) });
  if (r.ok) return bytes ? Buffer.from(await r.arrayBuffer()) : r.text();
  throw new Error([401, 403].includes(r.status) ? "Garmin weigert de sleutel. Maak een nieuwe aan in Garmin Connect." : `Garmin gaf foutcode ${r.status}.`);
}
const list = (x) => (Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x).find(Array.isArray) ?? [] : []);

const out = { at: new Date().toISOString(), activities: [], rest: {}, details: {}, zones: [] };
/** Je naam en profielfoto heeft Movara niet nodig. */
const anonymous = (a) => Object.fromEntries(Object.entries(a).filter(([k]) => !/^owner/.test(k)));
try {
  const token = (await request("/personalapitoken-service/personal-api/personal-api-key/token", { method: "POST", headers: { Accept: "*/*", Authorization: `ApiKey ${KEY}` } })).trim();
  const get = async (path) => { const t = await request(path, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } }); const d = t ? JSON.parse(t) : null; if (!list(d).length) console.log(`Leeg antwoord van ${path.split("?")[0]}: ${d && typeof d === "object" ? `velden ${Object.keys(d).join(", ") || "geen"}` : "niets"}`); return list(d); };
  for (let start = 0; start < 2000; start += 100) {
    const page = await get(`/activitylist-service/activities/search/activities?start=${start}&limit=100&startDate=${day(DAYS)}&endDate=${day(0)}`);
    out.activities.push(...page.map(anonymous));
    if (page.length < 100) break;
  }
  const old = (await vorige("garmin")) ?? {};
  // Wat eerder is opgehaald blijft staan. De laatste dagen kunnen nog veranderen.
  out.rest = { ...old.rest };
  const known = Object.keys(out.rest).length ? Math.min(DAYS, 14) : DAYS;
  try {
    for (let end = 0; end < known; end += 14) for (const d of await get(`/usersummary-service/v2/dailysummaries?startDate=${day(Math.min(DAYS, end + 13))}&endDate=${day(end)}`)) if (d.calendarDate && d.heartRate?.restingValue) out.rest[d.calendarDate] = d.heartRate.restingValue;
  } catch (e) { console.log(`Rusthartslag niet opgehaald. ${e.message}`); }
  try { out.zones = await get("/biometric-service/heartRateZones/v2"); } catch (e) { out.zones = old.zones ?? []; console.log(`Hartslagzones niet opgehaald. ${e.message}`); }
  // Per activiteit één keer het bestand van het horloge. Gaat het mis, dan proberen we het de volgende keer weer.
  let left = 60;
  for (const a of out.activities) {
    const id = a.activityId, done = old.details?.[id];
    if (done) out.details[id] = done;
    // Bestanden van voor de tijd per hartslag lezen we één keer opnieuw.
    if ((done && "beats" in done) || a.manualActivity || !a.distance || left-- <= 0) continue;
    try { out.details[id] = readFit(unzip(await request(`/download-service/files/activity/${id}`, { headers: { Accept: "*/*", Authorization: `Bearer ${token}` } }, true))); }
    catch (e) { console.log(`Bestand van een activiteit niet gelezen: ${e.message}`); }
  }
} catch (e) {
  out.error = /^Garmin /.test(e.message) ? e.message : "Garmin is niet bereikbaar. De repo probeert het later opnieuw.";
}
await bewaar("garmin", out);
console.log(out.error ?? `${out.activities.length} activiteiten opgehaald. ${Object.keys(out.rest).length} dagen rusthartslag, ${Object.keys(out.details).length} bestanden.`);
