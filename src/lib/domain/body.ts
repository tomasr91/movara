import { BODY_AIMS, BODY_KIND, type BodyAimId } from "./aims";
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
const WEIGHT_BAND: Record<Goal, [number, number] | null> = {
  muscle: [0.001, 0.005], strength: [-0.001, 0.005], fat_loss: [-0.01, -0.0025], maintain: [-0.002, 0.002], endurance: null,
};
/** Met een eigen doelgewicht telt de kant die je op wilt. Afvallen mag tot 1% per week, want sneller kost mogelijk spier. */
const LOSE: [number, number] = [-0.01, 0.001], GAIN: [number, number] = [-0.001, 0.005], STAY: [number, number] = [-0.002, 0.002], THERE_KG = 0.5;
export function weightVerdict(goal: Goal, weight: number, perWeek: number, target: number | null = null): "ok" | "below" | "above" | null {
  const band = target === null ? WEIGHT_BAND[goal] : Math.abs(weight - target) <= THERE_KG ? STAY : weight > target ? LOSE : GAIN;
  if (!band) return null;
  const r = perWeek / weight;
  return r < band[0] ? "below" : r > band[1] ? "above" : "ok";
}

/* -------------------------------------------------------- Samenstelling */

export type BodyPoint = DayValue & { fat: number | null; lean: number | null; bone: number | null; water: number | null; bmr: number | null };
export type BodyPart = "muscle" | "fat" | "bone" | "water" | "bmr";
/** Eén schatting van de weegschaal. `now` is de laatste meting, `change` het verschil tussen de weekgemiddelden van nu en ongeveer vier weken eerder. */
export type BodyRow = { id: BodyPart; now: number; change: { value: number; days: number } | null; points: (DayValue & { raw: number })[] };
/** Zo rekent de weegschaal zelf ook: vetvrije massa is spier plus bot. Water en organen zitten bij spier in. */
export const muscleKg = (p: Pick<BodyPoint, "lean" | "bone">) => (p.lean !== null && p.bone !== null ? p.lean - p.bone : null);
const PART: Record<BodyPart, (p: BodyPoint) => number | null> = {
  muscle: muscleKg,
  fat: (p) => p.fat, bone: (p) => p.bone, water: (p) => (p.water === null ? null : (p.water / p.value) * 100), bmr: (p) => p.bmr,
};
const CHANGE_DAYS = 28, CHANGE_MIN = 14;
/** Wat de weegschaal naast het gewicht schat, over het laatste jaar. Wat hij niet meet ontbreekt. */
export function bodyRows(points: BodyPoint[], today: string): BodyRow[] {
  return (Object.keys(PART) as BodyPart[]).flatMap((id) => {
    const raw = points.flatMap((p) => { const value = PART[id](p); return value === null ? [] : [{ date: p.date, value }]; }).sort((a, b) => a.date.localeCompare(b.date)), last = raw.at(-1);
    if (!last) return [];
    const mean = movingAverage(raw), old = mean.filter((p) => p.date <= addDays(last.date, -CHANGE_DAYS)).at(-1) ?? mean[0], days = diffDays(last.date, old.date);
    return [{ id, now: last.value, change: days >= CHANGE_MIN ? { value: mean.at(-1)!.value - old.value, days } : null, points: mean.map((p, i) => ({ ...p, raw: raw[i].value })).filter((p) => p.date >= addDays(today, -365)) }];
  });
}
/** Spier, vet en bot in kilo's van de laatste meting die dat alle drie geeft. Samen het hele gewicht, want vet is wat er naast de vetvrije massa overblijft. */
export function bodySplit(points: BodyPoint[]): { date: string; muscle: number; fat: number; bone: number } | null {
  const p = points.filter((x) => x.lean !== null && x.bone !== null).at(-1);
  return p ? { date: p.date, muscle: p.lean! - p.bone!, fat: p.value - p.lean!, bone: p.bone! } : null;
}

/** Hoe ver je bent met een doel voor je lichaam. `now` is het gemiddelde over zeven dagen, `share` het deel van de weg sinds je het doel zette. */
export type BodyGoal = { id: BodyAimId; now: number; target: number; share: number | null; reached: boolean };
export function bodyNow(points: BodyPoint[], id: BodyAimId): number | null {
  const value = (p: BodyPoint) => (id === "weight" ? p.value : PART[id](p));
  return movingAverage(points.flatMap((p) => { const v = value(p); return v === null ? [] : [{ date: p.date, value: v }]; })).at(-1)?.value ?? null;
}
export function bodyGoals(points: BodyPoint[], goals: { kind: string; target: number; startValue: number | null }[]): BodyGoal[] {
  return BODY_AIMS.flatMap((id) => {
    const g = goals.find((x) => x.kind === BODY_KIND[id]), now = bodyNow(points, id);
    if (!g || now === null) return [];
    const way = g.startValue === null ? 0 : g.target - g.startValue, share = way ? Math.min(1, Math.max(0, (now - g.startValue!) / way)) : null;
    return [{ id, now, target: g.target, share, reached: share === null ? Math.abs(now - g.target) < 0.05 : share === 1 }];
  });
}

/* ------------------------------------------------------------------- Eiwit */

/** Bovenkant van je range in gram eiwit per kg lichaamsgewicht, binnen de gangbare bandbreedte van 1,6 tot 2,2. */
export const PROTEIN_PER_KG: Record<Goal, number> = { muscle: 1.8, strength: 1.8, fat_loss: 2.2, maintain: 1.6, endurance: 1.6 };
const PROTEIN_FALLBACK_G = 120;

/** Je dag is goed vanaf 80% van de bovenkant, bij 1,8 gram per kilo dus ongeveer 1,4. */
const FLOOR = 0.8;
/** De onderkant van de range. Die is overal het doel: de balk, de ring, de tips en de coach rekenen ermee. */
export const proteinFloor = (top: number) => Math.round((top * FLOOR) / 5) * 5;

export function proteinGoal(o: {
  mode: string; manualG: number | null; perKg: number | null; goal: Goal; weightKg: number | null;
}): { /** Vanaf hier is je dag gehaald. */ grams: number; /** Meer dan dit hoeft niet. */ top: number; basis: "manual" | "weight" | "fallback"; perKg: number; /** Gram per kilo aan de onderkant. */ fromPerKg: number } {
  const perKg = o.perKg ?? PROTEIN_PER_KG[o.goal], range = (top: number) => ({ grams: proteinFloor(top), top, perKg, fromPerKg: perKg * FLOOR });
  if (o.mode === "manual" && o.manualG) return { ...range(o.manualG), basis: "manual" };
  if (!o.weightKg) return { ...range(PROTEIN_FALLBACK_G), basis: "fallback" };
  return { ...range(Math.round((o.weightKg * perKg) / 5) * 5), basis: "weight" };
}
