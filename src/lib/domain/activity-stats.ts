import { stableId } from "../uuid";
import { addDays, addMonths, diffDays, monthStart, weekStart } from "./dates";
import { CATEGORIES, type ActivityRow, type Category, type PaceUnit } from "./types";

const between = (rows: ActivityRow[], a: string, b: string) => rows.filter((r) => r.date >= a && r.date <= b);

export type Totals = {
  count: number; seconds: number; meters: number; days: number; volumeKg: number;
  byCategory: Record<Category, { count: number; seconds: number; meters: number }>;
};
export function totals(rows: ActivityRow[]): Totals {
  const by = Object.fromEntries(CATEGORIES.map((c) => [c, { count: 0, seconds: 0, meters: 0 }])) as Totals["byCategory"];
  let seconds = 0, meters = 0, volumeKg = 0;
  for (const r of rows) {
    seconds += r.durationS; meters += r.distanceM ?? 0; volumeKg += r.volumeKg ?? 0;
    const b = by[r.category]; b.count++; b.seconds += r.durationS; b.meters += r.distanceM ?? 0;
  }
  return { count: rows.length, seconds, meters, days: new Set(rows.map((r) => r.date)).size, volumeKg, byCategory: by };
}

export const inWeek = (rows: ActivityRow[], day: string) => between(rows, weekStart(day), addDays(weekStart(day), 6));
/** De laatste `n` dagen, vandaag meegerekend. */
export const inLastDays = (rows: ActivityRow[], day: string, n: number) => between(rows, addDays(day, 1 - n), day);
export const inMonth = (rows: ActivityRow[], day: string) => between(rows, monthStart(day), addDays(addMonths(monthStart(day), 1), -1));
export const inYear = (rows: ActivityRow[], day: string) => rows.filter((r) => r.date.slice(0, 4) === day.slice(0, 4));
export const inRange = between;

/** Gemiddeld per week over de weken waarin gegevens konden bestaan. */
export function averagePerWeek(rows: ActivityRow[], from: string, today: string) {
  const first = rows.length ? rows.reduce((m, r) => (r.date < m ? r.date : m), rows[0].date) : today;
  const start = first > from ? first : from;
  const weeks = Math.max(1, (diffDays(today, start) + 1) / 7);
  return rows.filter((r) => r.date >= start && r.date <= today).length / weeks;
}

const GAP = 30 * 60_000;
/**
 * Eén keer sporten kan uit meer activiteiten bestaan, zoals infietsen en daarna krachttraining. Wat binnen een half uur op
 * elkaar volgt is samen één sportmoment, en dat heet kracht als er kracht bij zat.
 */
export function moments(rows: ActivityRow[]): ActivityRow[] {
  const out: ActivityRow[] = [];
  let end = -Infinity;
  for (const r of [...rows].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    const start = Date.parse(r.startedAt), stop = start + r.durationS * 1000, last = out.at(-1);
    if (last && last.date === r.date && start - end <= GAP) { if (r.category === "strength" && last.category !== "strength") out[out.length - 1] = { ...last, category: "strength" }; end = Math.max(end, stop); }
    else { out.push(r); end = stop; }
  }
  return out;
}

/** Sportmomenten per week in één maand: totaal, en verdeeld over kracht en al het andere (cardio). Niet afgerond. */
export type WeekMix = { total: number; cardio: number; strength: number };
/**
 * Gemiddeld per week voor de laatste `n` maanden, oudste eerst. De lopende maand telt tot en met vandaag, de eerste maand
 * vanaf de eerste activiteit. `value` is null voor maanden waarin nog niets werd bijgehouden.
 */
export function monthTrend(all: ActivityRow[], today: string, n: number): { month: string; value: WeekMix | null }[] {
  const rows = moments(all), first = rows.reduce((m, r) => (r.date < m ? r.date : m), today);
  return Array.from({ length: n }, (_, i) => {
    const month = addMonths(monthStart(today), i + 1 - n), last = addDays(addMonths(month, 1), -1), end = last < today ? last : today;
    if (!rows.length || end < first) return { month, value: null };
    const total = averagePerWeek(rows, month, end), inside = between(rows, month, end), share = inside.length ? inside.filter((r) => r.category === "strength").length / inside.length : 0;
    return { month, value: { total, strength: total * share, cardio: total * (1 - share) } };
  });
}

/** De drie soorten in de heatmap. Fietsen naar werk staat los van cardio en telt niet als sportmoment. */
export type HeatKind = "cardio" | "strength" | "commute";
export const HEAT_WEEKS = 26;
const COMMUTE = stableId("sport:woon-werk-elektrisch");
/** Null voor andere dagelijkse beweging, zoals een kort ommetje. Die krijgt geen kleur. */
export const heatKind = (r: ActivityRow & { countsAsSport: boolean }): HeatKind | null => (r.typeId === COMMUTE ? "commute" : !r.countsAsSport ? null : r.category === "strength" ? "strength" : "cardio");

export type HeatDay = { date: string; count: number; kinds: HeatKind[] };
/**
 * Een vakje per dag over een half jaar, per week van maandag tot en met zondag. De laatste kolom is deze week; ligt `day`
 * eerder, dan schuift het venster met hele halve jaren terug tot die dag erin valt.
 */
export function heatmap(rows: (ActivityRow & { countsAsSport: boolean })[], today: string, day: string): { from: string; to: string; weeks: HeatDay[][]; months: { month: string; at: number }[]; perMonth: ({ month: string } & Record<HeatKind, number>)[] } {
  const span = HEAT_WEEKS * 7, latest = addDays(weekStart(today), 7 - span), back = day < latest ? Math.ceil(diffDays(latest, day) / span) : 0, from = addDays(latest, -back * span), last = addDays(from, span - 1), to = last < today ? last : today;
  const byDay = new Map<string, HeatDay>(), perMonth = new Map<string, { month: string } & Record<HeatKind, number>>();
  for (const r of between(rows, from, to) as typeof rows) {
    const d = byDay.get(r.date) ?? { date: r.date, count: 0, kinds: [] }, k = heatKind(r), month = monthStart(r.date);
    d.count++; byDay.set(r.date, d);
    if (!k) continue;
    if (!d.kinds.includes(k)) d.kinds.push(k);
    const m = perMonth.get(month) ?? { month, cardio: 0, strength: 0, commute: 0 }; m[k]++; perMonth.set(month, m);
  }
  const weeks = Array.from({ length: HEAT_WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => { const date = addDays(from, w * 7 + d); return byDay.get(date) ?? { date, count: 0, kinds: [] }; }));
  // Een maand staat boven de eerste week die in die maand begint. De eerste kolom alleen als er ruimte is voor de naam.
  const starts = weeks.map((w, at) => ({ month: monthStart(w[0].date), at })).filter((x, i, a) => !i || a[i - 1].month !== x.month), months = starts.filter((x, i) => i > 0 || !starts[1] || starts[1].at >= 3);
  return { from, to, weeks, months, perMonth: [...perMonth.values()].sort((a, b) => b.month.localeCompare(a.month)) };
}

/** Seconden per km, of per 100 m bij zwemmen. */
export function pace(durationS: number, distanceM: number | null, unit: PaceUnit | null): number | null {
  if (!distanceM || !unit) return null;
  return unit === "km_h" ? distanceM / 1000 / (durationS / 3600) : unit === "min_km" ? durationS / (distanceM / 1000) : durationS / (distanceM / 100);
}

/* ---------------------------------------------------------------- Hardlopen */

export const RUN_MARKS = [
  { m: 1000, label: "1 km" }, { m: 5000, label: "5 km" }, { m: 10000, label: "10 km" },
  { m: 15000, label: "15 km" }, { m: 21097, label: "halve marathon" }, { m: 42195, label: "marathon" },
];
export type RunRecord = { kind: string; activityId: string; date: string; value: number; previous: number | null; detail: string };

/**
 * Tempo-records gelden voor het gemiddelde tempo van lopen van minstens die
 * afstand. "Snelste 1 km" bestaat alleen als er splits zijn.
 */
export function runRecords(rows: (ActivityRow & { splits?: { km: number; seconds: number }[] | null })[]): RunRecord[] {
  const best = new Map<string, number>();
  const out: RunRecord[] = [];
  const attempt = (r: ActivityRow, kind: string, value: number, better: (a: number, b: number) => boolean, detail: string) => {
    const prev = best.get(kind) ?? null;
    if (prev !== null && !better(value, prev)) return;
    best.set(kind, value);
    out.push({ kind, activityId: r.id, date: r.date, value, previous: prev, detail });
  };
  for (const r of rows.filter((x) => x.category === "run" && x.distanceM).sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const km = r.distanceM! / 1000;
    attempt(r, "run_distance", r.distanceM!, (a, b) => a > b, `${km.toFixed(1).replace(".", ",")} km`);
    const p = Math.round(r.durationS / km);
    for (const mark of RUN_MARKS) {
      if (mark.m === 1000 || r.distanceM! < mark.m) continue;
      attempt(r, `run_pace_${mark.m}`, p, (a, b) => a < b, `over ${km.toFixed(1).replace(".", ",")} km`);
    }
    const full = (r.splits ?? []).filter((s) => s.km >= 0.99);
    if (full.length) attempt(r, "run_pace_1000", Math.round(Math.min(...full.map((s) => s.seconds / s.km))), (a, b) => a < b, "snelste kilometer");
  }
  return out;
}

/* --------------------------------------------------------- Dubbele herkenning */

export type DuplicateCandidate = { id: string; category: Category; startedAt: Date; durationS: number; distanceM: number | null };
/** Zelfde soort sport, minstens de helft overlap in tijd en een vergelijkbare afstand. */
export function isDuplicate(a: DuplicateCandidate, b: DuplicateCandidate): boolean {
  if (a.category !== b.category) return false;
  const as = a.startedAt.getTime(), bs = b.startedAt.getTime();
  const overlap = Math.min(as + a.durationS * 1000, bs + b.durationS * 1000) - Math.max(as, bs);
  if (overlap < Math.min(a.durationS, b.durationS) * 1000 * 0.5) return false;
  if (a.distanceM && b.distanceM) return Math.abs(a.distanceM - b.distanceM) / Math.max(a.distanceM, b.distanceM) <= 0.15;
  return true;
}

/** Een korte wandeling is dagelijkse beweging, geen sportmoment. */
export function walkCounts(w: { durationS: number; distanceM: number | null }, min: { minutes: number; km: number }) {
  return w.durationS >= min.minutes * 60 || (w.distanceM ?? 0) >= min.km * 1000;
}
