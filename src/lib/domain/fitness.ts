import { addDays } from "./dates";
import type { ActivityRow } from "./types";

/** Afstand en kilometers van een activiteit met slechte gps tellen nergens in mee. Tijd en hartslag wel. */
export const trusted = (rows: ActivityRow[]): ActivityRow[] => rows.map((a) => (a.gpsOff ? { ...a, distanceM: null, splits: null } : a));

export type FitnessPoint = { date: string; value: number };
/** VO2 max van het laatste jaar, één punt per dag. Het horloge schat hem bij hardlopen en wandelen. */
export function fitnessLine(rows: ActivityRow[], today: string): FitnessPoint[] {
  const by = new Map(rows.filter((a) => a.vo2max && a.date > addDays(today, -365) && a.date <= today).sort((a, b) => a.startedAt.localeCompare(b.startedAt)).map((a) => [a.date, a.vo2max!] as const));
  return [...by].map(([date, value]) => ({ date, value }));
}

/** Een schatting van een horloge zegt pas iets na een paar loops met goede gps. */
export const VO2_RUNS = 4;
const VO2_DAYS = 84;
/** Dagen in de laatste twaalf weken met een loop met goede gps waaruit een VO2 max kwam. Tot `VO2_RUNS` gaat Conditie over je minuten. */
export function fitnessRuns(rows: ActivityRow[], today: string): { count: number; enough: boolean } {
  const count = new Set(rows.filter((a) => a.category === "run" && a.vo2max && !a.gpsOff && a.date > addDays(today, -VO2_DAYS) && a.date <= today).map((a) => a.date)).size;
  return { count, enough: count >= VO2_RUNS };
}
const minutes = (rows: ActivityRow[], from: string, to: string) => rows.filter((r) => r.category !== "strength" && r.date >= from && r.date <= to).reduce((n, r) => n + r.durationS, 0) / 60;
/** Minuten cardio per zeven dagen, van oud naar nieuw. De laatste loopt tot en met vandaag. */
export const cardioWeeks = (rows: ActivityRow[], today: string, weeks = 8) => Array.from({ length: weeks }, (_, i) => { const to = addDays(today, -7 * (weeks - 1 - i)), from = addDays(to, -6); return { from, to, minutes: Math.round(minutes(rows, from, to)) }; });
/** Gemiddeld per week over de laatste vier weken. */
export const cardioMinutes = (rows: ActivityRow[], today: string) => Math.round(minutes(rows, addDays(today, -27), today) / 4);

const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
/** Vanaf één punt verschil: een schatting van het horloge schommelt zelf al een paar tienden. */
export const VO2_STEP = 1;
/** De laatste zes weken tegenover de vier maanden ervoor. Null als een van beide ontbreekt. */
export function fitnessChange(rows: ActivityRow[], today: string): { from: number; now: number; change: number } | null {
  const line = fitnessLine(rows, today), cut = addDays(today, -42), now = line.filter((p) => p.date > cut), old = line.filter((p) => p.date <= cut && p.date > addDays(today, -168));
  if (!now.length || !old.length) return null;
  const a = mean(old.map((p) => p.value)), b = mean(now.map((p) => p.value));
  return { from: a, now: b, change: b - a };
}

/**
 * Je eigen grens voor rustig lopen gaat voor op de zones van Garmin. Zone 1 en 2 lopen dan door tot die grens, en wat daarvan
 * in zone 3 viel schuift mee. Kan dat voor een loop niet precies, dan vervallen de zones: liever niets dan een andere grens.
 */
export function withEasy(rows: ActivityRow[], under: number | null | undefined): ActivityRow[] {
  return !under ? rows : rows.map((a) => {
    const z = a.hrZones, b = z?.beats;
    if (a.category !== "run" || !z || z.easy === under - 1) return a;
    const beats = b?.seconds.reduce((x, y) => x + y, 0) ?? 0;
    if (!b || !beats || z.seconds.length !== 5) return { ...a, hrZones: null };
    const total = z.seconds.reduce((x, y) => x + y, 0), easy = Math.round((total * b.seconds.reduce((n, s, i) => (b.from + i < under ? n + s : n), 0)) / beats), hard = Math.min(total - easy, z.seconds[3] + z.seconds[4]), top = Math.min(hard, z.seconds[4]), low = Math.min(easy, z.seconds[0]);
    return { ...a, hrZones: { ...z, easy: under - 1, seconds: [low, easy - low, total - easy - hard, hard - top, top] } };
  });
}

/** Welk deel van de tijd je boven je rustige zone zat (zone 3 en hoger) en hoeveel daarvan echt hard was (zone 4 en 5). Null onder de twintig minuten. */
export function zoneShare(rows: ActivityRow[]): { above: number; hard: number; easy: number | null; count: number } | null {
  const zoned = rows.filter((a) => a.hrZones?.seconds.length === 5), sum = (from: number) => zoned.reduce((n, a) => n + a.hrZones!.seconds.slice(from).reduce((x, y) => x + y, 0), 0), all = sum(0);
  return all >= 1200 ? { above: sum(2) / all, hard: sum(3) / all, easy: zoned.findLast((a) => a.hrZones!.easy)?.hrZones!.easy ?? null, count: zoned.length } : null;
}

const median = (n: number[]) => { const s = [...n].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Verdeling van je tempo over één loop, uit hele kilometers. Seconden per kilometer. Null als je gelijkmatig liep of er te weinig kilometers zijn. */
export function pacing(a: ActivityRow): { kind: "fast_start" | "fade" | "fast_finish"; first: number; middle: number; last: number } | null {
  const k = (a.splits ?? []).filter((s) => s.km >= 0.99).map((s) => s.seconds / s.km);
  if (k.length < 4) return null;
  const third = Math.max(1, Math.floor(k.length / 3)), first = k[0], last = mean(k.slice(-third)), middle = median(k.slice(1, -1)), out = { first, middle, last };
  if (first <= middle * 0.94 && last >= first * 1.06) return { kind: "fast_start", ...out };
  if (last >= middle * 1.08) return { kind: "fade", ...out };
  return k.at(-1)! <= middle * 0.9 && k.at(-1)! < first ? { kind: "fast_finish", ...out, last: k.at(-1)! } : null;
}
