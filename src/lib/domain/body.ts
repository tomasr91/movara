import { addDays, diffDays } from "./dates";
import type { Goal } from "./types";

export type DayValue = { date: string; value: number };

/** Gemiddelde van de metingen in de 7 dagen tot en met elke meting. */
export function movingAverage(points: DayValue[], window = 7): DayValue[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((p) => {
    const from = addDays(p.date, 1 - window);
    const w = sorted.filter((q) => q.date >= from && q.date <= p.date);
    return { date: p.date, value: w.reduce((n, q) => n + q.value, 0) / w.length };
  });
}

/** Kleinste-kwadratenhelling in eenheden per week. Vraagt 5 metingen over 14 dagen. */
export function weeklySlope(points: DayValue[]): { perWeek: number; n: number; days: number } | null {
  if (points.length < 5) return null;
  const s = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const days = diffDays(s.at(-1)!.date, s[0].date);
  if (days < 14) return null;
  const xs = s.map((p) => diffDays(p.date, s[0].date)), ys = s.map((p) => p.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const num = xs.reduce((n, x, i) => n + (x - mx) * (ys[i] - my), 0), den = xs.reduce((n, x) => n + (x - mx) ** 2, 0);
  return { perWeek: (num / den) * 7, n: s.length, days };
}

/** Verwachte bandbreedte per week, als deel van het lichaamsgewicht. */
export const WEIGHT_BAND: Record<Goal, [number, number] | null> = {
  muscle: [0.001, 0.005], strength: [-0.001, 0.005], fat_loss: [-0.01, -0.0025], maintain: [-0.002, 0.002], endurance: null,
};
export function weightVerdict(goal: Goal, weight: number, perWeek: number): "ok" | "below" | "above" | null {
  const band = WEIGHT_BAND[goal];
  if (!band) return null;
  const r = perWeek / weight;
  return r < band[0] ? "below" : r > band[1] ? "above" : "ok";
}

/* ------------------------------------------------------------------- Eiwit */

/** Gram eiwit per kg lichaamsgewicht, binnen de gangbare bandbreedte van 1,6 tot 2,2. */
export const PROTEIN_PER_KG: Record<Goal, number> = { muscle: 1.8, strength: 1.8, fat_loss: 2.2, maintain: 1.6, endurance: 1.6 };
export const PROTEIN_FALLBACK_G = 120;

export function proteinGoal(o: {
  mode: string; manualG: number | null; perKg: number | null; goal: Goal; weightKg: number | null;
}): { grams: number; basis: "manual" | "weight" | "fallback"; perKg: number } {
  const perKg = o.perKg ?? PROTEIN_PER_KG[o.goal];
  if (o.mode === "manual" && o.manualG) return { grams: o.manualG, basis: "manual", perKg };
  if (!o.weightKg) return { grams: PROTEIN_FALLBACK_G, basis: "fallback", perKg };
  return { grams: Math.round((o.weightKg * perKg) / 5) * 5, basis: "weight", perKg };
}

/* -------------------------------------------------------------- Verbanden */

export type Correlation = { r: number; n: number; strength: "none" | "weak" | "moderate" | "strong" };
/** Pearson. Onder 12 waarnemingen zeggen we niets. */
export function correlate(pairs: [number, number][]): Correlation | null {
  const n = pairs.length;
  if (n < 12) return null;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / n, my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (!sxx || !syy) return null;
  const r = sxy / Math.sqrt(sxx * syy), a = Math.abs(r);
  // Drempel volgt ruwweg het 95%-betrouwbaarheidsniveau bij deze steekproef.
  if (a < 2 / Math.sqrt(n)) return { r, n, strength: "none" };
  return { r, n, strength: a < 0.3 ? "weak" : a < 0.5 ? "moderate" : "strong" };
}
