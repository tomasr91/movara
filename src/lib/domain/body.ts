import { BODY_AIMS, BODY_KIND, type BodyAimId } from "./aims";
import { addDays, addMonths, dayInZone, diffDays, monthStart } from "./dates";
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
/** Met een gewichtsdoel gaat afvallen in kleine stappen (`STEP`). Dan is ongeveer de helft van dat tempo al genoeg. */
const SLOW_LOSS = -0.0014;
export function weightVerdict(goal: Goal, weight: number, perWeek: number, hasAim = false): "ok" | "below" | "above" | null {
  const own = WEIGHT_BAND[goal], band = own && hasAim && goal === "fat_loss" ? [own[0], SLOW_LOSS] : own;
  if (!band) return null;
  const r = perWeek / weight;
  return r < band[0] ? "below" : r > band[1] ? "above" : "ok";
}

/* -------------------------------------------------------- Samenstelling */

export type BodyPoint = DayValue & { fat: number | null; lean: number | null; bone: number | null; water: number | null; bmr: number | null };
export type BodyPart = "muscle" | "fat";
/** Eén schatting van de weegschaal. `now` is de laatste meting, `change` het verschil tussen de weekgemiddelden van nu en ongeveer vier weken eerder. */
export type BodyRow = { id: BodyPart; now: number; change: { value: number; days: number } | null; points: (DayValue & { raw: number })[] };
/** Zo rekent de weegschaal zelf ook: vetvrije massa is spier plus bot. Water en organen zitten bij spier in. */
export const muscleKg = (p: Pick<BodyPoint, "lean" | "bone">) => (p.lean !== null && p.bone !== null ? p.lean - p.bone : null);
const PART: Record<BodyPart, (p: BodyPoint) => number | null> = {
  muscle: muscleKg,
  fat: (p) => p.fat,
};
/** Waar een doel voor kan staan: ook je gewicht zelf. */
const OF: Record<BodyAimId, (p: BodyPoint) => number | null> = { weight: (p) => p.value, ...PART };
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
/**
 * Zoveel verandert er realistisch per stap, met het aantal maanden van een stap. Gewicht: ongeveer 0,8 kg per maand, rustig genoeg om vooral vet te verliezen. Spier: krachttraining geeft in onderzoek gemiddeld 1,1 kg vetvrije massa in
 * 13 weken (Morton e.a., 2018), maar zo snel blijft het geen jaar gaan en vet verliezen remt. Vet: ruim haalbaar bij een klein tekort.
 */
const STEP: Record<BodyAimId, [number, number]> = { weight: [0.8, 1], muscle: [0.6, 3], fat: [1.3, 3] };
/** Een stap is pas gehaald op het gemiddelde van minstens zoveel metingen in twee weken, want één weging schommelt te veel. */
const SURE_DAYS = 14, SURE_COUNT = 3;
/** Een tussendoel. `date` is wanneer je het haalde, of wanneer het op de planning staat. */
export type BodyStep = { value: number; date: string; reached: boolean };
/** Een stap verder, op de eerste van de maand die het dichtst bij ligt. */
const stepAfter = (d: string, months: number) => monthStart(addMonths(addDays(d, 15), months));
/** De weg naar je einddoel in gelijke stappen. Haal je er een eerder, dan schuift de rest naar voren. Is de dag voorbij en ben je er nog niet, dan krijg je er steeds een maand bij. */
export function bodySteps(id: BodyAimId, points: DayValue[], o: { start: number; target: number; since: string; today: string }): BodyStep[] {
  const way = o.target - o.start, n = Math.max(1, Math.round(Math.abs(way) / STEP[id][0])), up = way > 0;
  const own = points.filter((p) => p.date >= o.since).sort((a, b) => a.date.localeCompare(b.date));
  const sure = own.flatMap((p) => { const w = own.filter((q) => q.date > addDays(p.date, -SURE_DAYS) && q.date <= p.date); return w.length >= SURE_COUNT ? [{ date: p.date, value: w.reduce((s, q) => s + q.value, 0) / w.length }] : []; });
  let from = o.since;
  return Array.from({ length: n }, (_, i) => {
    const value = i === n - 1 ? o.target : Math.round((o.start + (way * (i + 1)) / n) * 10) / 10, hit = sure.find((p) => (up ? p.value >= value : p.value <= value));
    if (hit) return { value, date: (from = hit.date), reached: true };
    let date = stepAfter(from, STEP[id][1]);
    while (date <= o.today) date = addMonths(date, 1);
    return { value, date: (from = date), reached: false };
  });
}

/** Hoe ver je bent met een doel voor je lichaam. `now` is het gemiddelde over zeven dagen. `next` is het tussendoel waar je nu naartoe werkt, `share` het deel van de weg vanaf het vorige. */
export type BodyGoal = { id: BodyAimId; now: number; /** Waar je begon toen je het doel zette. */ start: number | null; target: number; /** De dag waarop je het doel zette. */ since: string; next: number; date: string | null; share: number | null; reached: boolean; steps: BodyStep[] };
export function bodyNow(points: BodyPoint[], id: BodyAimId): number | null {
  return movingAverage(points.flatMap((p) => { const v = OF[id](p); return v === null ? [] : [{ date: p.date, value: v }]; })).at(-1)?.value ?? null;
}
export function bodyGoals(points: BodyPoint[], goals: { kind: string; target: number; startValue: number | null; createdAt: Date | string }[], today: string, tz: string): BodyGoal[] {
  return BODY_AIMS.flatMap((id): BodyGoal[] => {
    const g = goals.find((x) => x.kind === BODY_KIND[id]), now = bodyNow(points, id);
    if (!g || now === null) return [];
    const since = dayInZone(new Date(g.createdAt), tz);
    if (g.startValue === null || g.startValue === g.target) return [{ id, now, start: g.startValue, target: g.target, since, next: g.target, date: null, share: null, reached: Math.abs(now - g.target) < 0.05, steps: [] }];
    const steps = bodySteps(id, points.flatMap((p) => { const value = OF[id](p); return value === null ? [] : [{ date: p.date, value }]; }), { start: g.startValue, target: g.target, since, today });
    const at = steps.findIndex((s) => !s.reached), step = steps[at], from = steps[at - 1]?.value ?? g.startValue;
    if (!step) return [{ id, now, start: g.startValue, target: g.target, since, next: g.target, date: null, share: 1, reached: true, steps }];
    return [{ id, now, start: g.startValue, target: g.target, since, next: step.value, date: step.date, share: Math.min(1, Math.max(0, (now - from) / (step.value - from))), reached: false, steps }];
  });
}

/** Zoveel mag je gemiddelde naast de geplande lijn liggen. Kleiner is vooral vocht. */
const ON_PLAN = 0.4;
export type WeightPath = { /** Het oorspronkelijke plan, van je begin tot je einddoel. */ plan: DayValue[]; /** Je weekgemiddelde sinds het begin. */ line: DayValue[]; /** Losse wegingen. */ raw: DayValue[]; /** Pas vanaf drie metingen in twee weken. */ status: "ahead" | "on" | "behind" | null };
/** Je route naar een gewicht: wat de planning was toen je begon, en hoe het echt gaat. De planning schuift hier niet mee, anders lig je altijd op schema. */
export function weightPath(points: DayValue[], g: Pick<BodyGoal, "start" | "target" | "since">, today: string): WeightPath | null {
  if (g.start === null || g.start === g.target) return null;
  const plan = [{ date: g.since, value: g.start }, ...bodySteps("weight", [], { start: g.start, target: g.target, since: g.since, today: g.since }).map(({ date, value }) => ({ date, value }))];
  const here = (p: DayValue) => p.date >= g.since && p.date <= today, raw = points.filter(here).sort((a, b) => a.date.localeCompare(b.date)), line = movingAverage(points).filter(here), last = line.at(-1);
  const sure = raw.filter((p) => p.date > addDays(today, -SURE_DAYS)).length >= SURE_COUNT;
  if (!last || !sure) return { plan, line, raw, status: null };
  const i = plan.findIndex((p) => p.date >= last.date), b = plan[i], a = plan[i - 1], want = i < 0 ? g.target : !a ? b.value : a.value + ((b.value - a.value) * diffDays(last.date, a.date)) / diffDays(b.date, a.date);
  const ahead = g.target < g.start ? want - last.value : last.value - want;
  return { plan, line, raw, status: ahead > ON_PLAN ? "ahead" : ahead < -ON_PLAN ? "behind" : "on" };
}

/* ------------------------------------------------------------------- Eiwit */

/** Het meeste eiwit per kg lichaamsgewicht dat nog nut kan hebben. Bij kracht is dat 2,2: de bovenkant van de schatting van Morton e.a. (2018), die gemiddeld op 1,6 uitkwam. */
export const PROTEIN_PER_KG: Record<Goal, number> = { muscle: 2.2, strength: 2.2, fat_loss: 2.2, maintain: 1.8, endurance: 2 };
const PROTEIN_FALLBACK_G = 155;

/** Je dag is goed vanaf 65% van de bovenkant, bij 2,2 gram per kilo dus ongeveer 1,4. */
const FLOOR = 0.65;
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
