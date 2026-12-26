import { addDays, addMonths, daysInMonth, diffDays, findBucket, monthStart, weekStart, type Bucket } from "./dates";
import { CATEGORIES, type ActivityRow, type Category, type PaceUnit } from "./types";

const between = (rows: ActivityRow[], a: string, b: string) => rows.filter((r) => r.date >= a && r.date <= b);
const zero = () => Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;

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

export type SeriesPoint = { key: string; label: string; long: string; total: number } & Record<Category, number>;
export type SeriesMetric = "count" | "hours" | "km";

export function series(rows: ActivityRow[], bs: Bucket[], metric: SeriesMetric): SeriesPoint[] {
  const points = new Map(bs.map((b) => [b.key, { key: b.key, label: b.label, long: b.long, total: 0, ...zero() } as SeriesPoint]));
  for (const r of rows) {
    const b = findBucket(bs, r.date);
    if (!b) continue;
    const v = metric === "count" ? 1 : metric === "hours" ? r.durationS / 3600 : (r.distanceM ?? 0) / 1000;
    const p = points.get(b.key)!;
    p[r.category] += v; p.total += v;
  }
  return [...points.values()].map((p) => {
    for (const c of CATEGORIES) p[c] = Math.round(p[c] * 100) / 100;
    p.total = Math.round(p.total * 100) / 100;
    return p;
  });
}

export type MonthComparison = {
  metric: "count" | "hours" | "km"; current: number; previous: number; average3: number; lastYear: number | null;
};
/**
 * Vergelijkt de lopende maand eerlijk: van elke andere maand tellen alleen de
 * dagen tot en met dezelfde dag van de maand mee.
 */
export function compareMonths(rows: ActivityRow[], today: string): MonthComparison[] {
  const day = Number(today.slice(8));
  const upTo = (offset: number) => {
    const s = addMonths(monthStart(today), offset);
    return totals(between(rows, s, addDays(s, Math.min(day, daysInMonth(s)) - 1)));
  };
  const cur = upTo(0), prev = [upTo(-1), upTo(-2), upTo(-3)], ly = upTo(-12);
  const hasLastYear = rows.some((r) => r.date <= addDays(addMonths(monthStart(today), -11), -1));
  const pick = { count: (t: Totals) => t.count, hours: (t: Totals) => t.seconds / 3600, km: (t: Totals) => t.meters / 1000 };
  return (["count", "hours", "km"] as const).map((metric) => ({
    metric, current: pick[metric](cur), previous: pick[metric](prev[0]),
    average3: prev.reduce((n, t) => n + pick[metric](t), 0) / 3, lastYear: hasLastYear ? pick[metric](ly) : null,
  }));
}

/** Per sport: hoe vaak deze week, deze maand en dit jaar. */
export function frequency(rows: ActivityRow[], today: string) {
  const w = inWeek(rows, today), m = inMonth(rows, today), y = inYear(rows, today);
  const types = new Map<string, { typeId: string; name: string; icon: string; category: Category; week: number; month: number; year: number; all: number }>();
  for (const r of rows) {
    const t = types.get(r.typeId) ?? { typeId: r.typeId, name: r.typeName, icon: r.icon, category: r.category, week: 0, month: 0, year: 0, all: 0 };
    t.all++; types.set(r.typeId, t);
  }
  for (const r of w) types.get(r.typeId)!.week++;
  for (const r of m) types.get(r.typeId)!.month++;
  for (const r of y) types.get(r.typeId)!.year++;
  return [...types.values()].sort((a, b) => b.year - a.year || b.all - a.all);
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
