// Haalt je eigen trainingen op uit COMMIT (gemaakt door EGYM) en zet ze klaar voor Movara. Draait 's nachts via GitHub Actions.
// Geen officiële koppeling: dit gebruikt dezelfde adressen als de app, met je eigen login. Het wachtwoord gaat alleen naar die server.
import { mkdir, writeFile } from "node:fs/promises";

const user = process.env.COMMIT_EMAIL?.trim(), password = process.env.COMMIT_PASSWORD, brand = (process.env.COMMIT_MERK || "commit").trim().toLowerCase();
const DAYS = Math.min(3650, Math.max(1, Number(process.env.DAGEN) || 365)), DAY = 86_400_000;
if (!user || !password) { console.log("Geen COMMIT_EMAIL en COMMIT_PASSWORD ingesteld, niets te doen."); process.exit(0); }
if (!/^[a-z0-9-]+$/.test(brand)) { console.log("COMMIT_MERK klopt niet."); process.exit(1); }
const BASE = process.env.COMMIT_TEST_URL || `https://${brand}.netpulse.com`;
const EGYM = process.env.COMMIT_TEST_URL || "https://mobile-api.int.api.egym.com";
const HEADERS = { Accept: "application/json", "user-agent": "NetpulseFitness/3.11", "x-np-app-version": "3.11", "x-np-user-agent": "clientType=MOBILE_DEVICE; devicePlatform=ANDROID; deviceUid=movara; applicationName=NetpulseFitness; applicationVersion=3.11" };

class Known extends Error {}
/** Volgt geen doorverwijzing: het wachtwoord en de sessie horen nergens anders heen. */
async function request(path, init = {}) {
  const r = await fetch(BASE + path, { ...init, redirect: "error", headers: { ...HEADERS, ...init.headers }, signal: AbortSignal.timeout(60_000) });
  if (r.ok) return r;
  if ([401, 403].includes(r.status)) throw new Known(init.method ? "COMMIT weigert de login. Controleer COMMIT_EMAIL en COMMIT_PASSWORD in je repo." : "COMMIT geeft geen toegang tot je trainingen.");
  throw new Known(`COMMIT gaf foutcode ${r.status}.`);
}
const stamp = (t) => new Date(t).toISOString().replace(/\.\d+Z$/, "Z");

const out = { at: new Date().toISOString(), workouts: [] };
try {
  const login = await request("/np/exerciser/login", { method: "POST", body: new URLSearchParams({ username: user, password, relogin: "false" }) });
  const Cookie = login.headers.getSetCookie().map((c) => c.split(";", 1)[0]).join("; "), { uuid } = await login.json();
  if (typeof uuid !== "string" || !Cookie) throw new Known("COMMIT antwoordde anders dan verwacht bij het inloggen.");
  const seen = new Map(), now = Date.now();
  for (let end = now, start; end > now - DAYS * DAY; end = start) {
    start = Math.max(now - DAYS * DAY, end - 365 * DAY);
    const d = await (await request(`/workouts/api/workouts/v2.3/exercisers/${encodeURIComponent(uuid)}/workouts?completedAfter=${stamp(start)}&completedBefore=${stamp(end)}`, { headers: { Cookie } })).json();
    if (!Array.isArray(d?.workouts)) throw new Known("COMMIT antwoordde anders dan verwacht bij de trainingen.");
    for (const w of d.workouts) {
      // Wat COMMIT uit Garmin of een andere app overnam, slaan we over.
      // De beschrijving van elk apparaat (tekst, plaatjes) is veel en heeft Movara niet nodig.
      const exercises = (Array.isArray(w?.exercises) ? w.exercises : []).filter((e) => e?.source?.code !== "connected_app").map(({ exercise, ...e }) => e);
      if (w?.code && exercises.length) seen.set(w.code, { ...w, exercises });
    }
  }
  out.workouts = [...seen.values()];
  // De krachtmetingen staan bij EGYM zelf, met dezelfde sessie. Lukt dat niet, dan blijven de trainingen gewoon staan.
  try {
    const day = (t) => stamp(t).slice(0, 10), r = await fetch(`${EGYM}/measurements/api/v1.0/exercisers/${encodeURIComponent(uuid)}/strength?startDate=${day(now - DAYS * DAY)}&endDate=${day(now + DAY)}`, { redirect: "error", headers: { ...HEADERS, Cookie }, signal: AbortSignal.timeout(60_000) });
    const d = r.ok ? await r.json() : null;
    if (Array.isArray(d?.strengthMeasurements)) out.strength = d.strengthMeasurements.map(({ exercise, ...m }) => ({ ...m, exercise: { code: exercise?.code, label: exercise?.label } }));
    else console.log(`Krachtmetingen niet opgehaald (${r.status}).`);
  } catch { console.log("Krachtmetingen niet opgehaald."); }
} catch (e) {
  out.error = e instanceof Known ? e.message : "COMMIT is niet bereikbaar. Morgen probeert de repo het opnieuw.";
}
await mkdir("inbox", { recursive: true });
await writeFile("inbox/commit.json", JSON.stringify(out, null, 1));
console.log(out.error ?? `${out.workouts.length} trainingen en ${out.strength?.length ?? 0} krachtmetingen opgehaald.`);
