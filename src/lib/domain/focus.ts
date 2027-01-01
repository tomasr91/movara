import { addDays, diffDays } from "./dates";
import { strengthRows } from "./arm-strength";
import { cardioMinutes, fitnessLine, fitnessRuns } from "./fitness";
import { metric, untested, type CoachData } from "./insights";
import { cleanName } from "./loose-sets";
import { muscleAttention } from "./muscle-attention";
import { EXTRAS, gymPlan } from "./plan";
import { judge } from "./sport-tip";
import { enoughSets, growing, setsPerTraining } from "./aims";
import { muscleStats, performance, round, stagnation } from "./strength";
import { strengthTrends } from "./strength-tests";
import { MUSCLE_IDS, MUSCLE_LABEL, type MuscleId } from "./types";

/** De coach laat je één ding kiezen en volgt dat drie weken. Vandaag beginnen betekent dat vandaag al meetelt. */
export const FOCUS_WEEKS = 3;
/** Keuzes die over je conditie gaan. */
export const FITNESS = ["cardio_min", "vo2max"];
export type Point = { date: string; value: number };
/** Iets om aan te werken. `level` is hoe ver je bent (0 tot 1), `line` het verloop; er is er altijd één van. `metric` is ook de sleutel. */
export type Choice = { metric: string; title: string; value: number; sub: string; level?: number; line?: Point[]; target: number };
export type Chosen = { title: string; metric: string | null; baseline: number | null; startedOn: string; evaluateOn: string };
export type Column = { label: string; value: number | null; /** Hoe het getal er staat, als dat niet het getal zelf is. */ text?: string; /** De week is nog bezig. */ busy?: boolean };
export type Track = { metric: string; title: string; left: number; target: number; targetLabel: string; columns?: Column[]; line?: Point[]; /** Wat je ervoor doet. */ step: string; href: string; hint: string; /** De stand in een paar woorden. */ status: string };

const n1 = (n: number) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 }).format(n);
const BACK = 182;

/** Een oefening voor deze spier: de laatste die je deed, of anders het voorstel achter Gym. */
function exerciseFor(d: CoachData, m: MuscleId): { name: string; times: number } | null {
  const l = d.lifts.filter((x) => x.primary[0] === m && x.date > addDays(d.today, -56)).sort((a, b) => b.date.localeCompare(a.date))[0], name = l ? cleanName(l.exerciseName) : EXTRAS.find((e) => e.muscle === m)?.name;
  return name ? { name: name[0].toUpperCase() + name.slice(1), times: setsPerTraining([m], d.aims.focus) } : null;
}
/** De spier die het verst achterblijft. Eerst waar de nadruk ligt, en bij ongeveer gelijk je schouders en armen. */
function behind(d: CoachData): Choice | null {
  const { counted, muscles } = muscleAttention(d.activities, d.lifts, d.today, d.aims.focus).strength;
  if (counted < 2) return null;
  const grow = growing(d.aims.focus), order = [...grow, ...MUSCLE_IDS.filter((m) => !grow.includes(m))], tenth = (x: number) => Math.round(x * 10);
  const low = muscles.filter((m) => m.level < 1 && exerciseFor(d, m.id)), pool = low.some((m) => grow.includes(m.id)) ? low.filter((m) => grow.includes(m.id)) : low;
  const m = pool.sort((a, b) => tenth(a.level) - tenth(b.level) || order.indexOf(a.id) - order.indexOf(b.id))[0];
  return m ? { metric: `sets:${m.id}`, title: MUSCLE_LABEL[m.id], value: round(m.value), sub: `van ${m.enough} sets per week`, level: m.level, target: m.enough } : null;
}
/** Het verloop van één apparaat: de krachtmetingen, of zonder metingen je beste set per training. */
function strengthLine(d: CoachData, key: string): { name: string; line: Point[]; best: number; unit: string } | null {
  const [kind, slug] = key.split(":"), from = addDays(d.today, -BACK);
  if (kind === "test") { const t = strengthTrends(d.tests, d.today).find((x) => x.slug === slug); return t ? { name: t.name, line: t.points.filter((p) => p.date > from), best: t.best.value, unit: "kg" } : null; }
  const h = d.lifts.filter((l) => l.exerciseSlug === slug && l.date > from && l.date <= d.today).sort((a, b) => a.date.localeCompare(b.date)), line = h.flatMap((l) => { const value = performance(l); return value === null ? [] : [{ date: l.date, value: round(value) }]; });
  return line.length ? { name: cleanName(h[0].exerciseName), line, best: Math.max(...line.map((p) => p.value)), unit: h[0].bodyweight ? "keer" : "kg" } : null;
}
/** Een apparaat dat stilstaat. Alleen als er achter Gym ook iets voor klaarstaat: net zwaarder of lichter gezet krijgt eerst de tijd. */
function stalled(d: CoachData): Choice | null {
  const { by, stuck, weak } = judge(d), ready = new Set([...stuck, ...weak].map((x) => x.slug));
  const t = strengthTrends(d.tests, d.today).filter((x) => x.stalledWeeks !== null && (!by.has(x.slug) || ready.has(x.slug))).sort((a, b) => b.stalledWeeks! - a.stalledWeeks! || (a.change ?? 0) - (b.change ?? 0))[0];
  const h = t ? null : untested(d).filter((x) => x.at(-1)!.date > addDays(d.today, -21) && stagnation(x)?.stalled).sort((a, b) => +b[0].compound - +a[0].compound)[0], key = t ? `test:${t.slug}` : h ? `e1rm:${h[0].exerciseSlug}` : null, s = key && strengthLine(d, key);
  return key && s ? { metric: key, title: s.name, value: s.line.at(-1)!.value, sub: `${s.unit}, je beste was ${n1(s.best)}`, line: s.line, target: s.best } : null;
}
/** Zonder eigen doel één punt erbij: dat is meer dan een schatting van een horloge vanzelf schommelt. */
const fitnessTarget = (now: number, aim: number | null) => aim ?? Math.round(now) + 1;
function fitness(d: CoachData): Choice | null {
  const aim = d.aims.vo2max;
  // Zonder genoeg loops zegt VO2 max nog niets, dan gaat het om wat je doet.
  if (!fitnessRuns(d.activities, d.today).enough) {
    const min = cardioMinutes(d.activities, d.today);
    return min && min < d.aims.minutes ? { metric: "cardio_min", title: "Conditie", value: min, sub: `van ${d.aims.minutes} min cardio per week`, level: min / d.aims.minutes, target: d.aims.minutes } : null;
  }
  const line = fitnessLine(d.activities, d.today), now = line.at(-1)?.value;
  if (!now || (aim !== null && now >= aim)) return null;
  const target = fitnessTarget(now, aim);
  return { metric: "vo2max", title: "Conditie", value: now, sub: `VO2 max, doel ${n1(target)}`, line, target };
}
/** Hooguit drie keuzes: een spier, een apparaat dat stilstaat en je conditie. De eerste raadt Movara aan. */
export const focusChoices = (d: CoachData): Choice[] => [behind(d), stalled(d), fitness(d)].filter((x): x is Choice => x !== null);

const weekSets = (d: CoachData, m: MuscleId, from: string, to: string) => round(muscleStats(d.lifts.filter((l) => l.date >= from && l.date <= to))[m].sets);
/** Sets of minuten per week sinds je begon, een kolom per week. Een week die nog moet komen is null. */
function weeks(d: CoachData, c: Chosen, sum: (from: string, to: string) => number): Column[] {
  return Array.from({ length: Math.max(1, Math.ceil(diffDays(c.evaluateOn, c.startedOn) / 7)) }, (_, i) => { const from = addDays(c.startedOn, i * 7), to = addDays(from, 6); return { label: `Week ${i + 1}`, value: from > d.today ? null : sum(from, to), busy: from <= d.today && to >= d.today }; });
}

const weekMinutes = (d: CoachData, from: string, to: string) => Math.round(d.activities.filter((a) => a.category !== "strength" && a.date >= from && a.date <= to).reduce((n, a) => n + a.durationS, 0) / 60);
const FITTER = "Elke week korte blokken en een rustige loop";

/** Hoe het gaat met wat je koos. Null als er niets te volgen valt, bijvoorbeeld bij een advies van voor deze versie. */
export function track(d: CoachData, c: Chosen): Track | null {
  const [kind, arg] = (c.metric ?? "").split(":"), base = { metric: c.metric ?? "", title: c.title, left: Math.max(0, diffDays(c.evaluateOn, d.today)) };
  if (kind === "sets" && MUSCLE_IDS.includes(arg as MuscleId)) {
    const m = arg as MuscleId, e = exerciseFor(d, m), target = enoughSets(m, d.aims.focus), cols = weeks(d, c, (from, to) => weekSets(d, m, from, to)), now = cols.filter((x) => x.value !== null).at(-1)!;
    return { ...base, target, targetLabel: `Doel ${target} sets per week`, columns: [{ label: "Start", value: c.baseline ?? 0 }, ...cols], step: e ? `${e.name}, ${e.times}x per training` : `${target} sets per week`, href: "/sportschool", hint: EXTRAS.some((x) => x.muscle === m) ? "Staat klaar achter Gym, na het rondje" : "Staat klaar achter Gym", status: `Deze week ${n1(now.value!)} van ${target} sets` };
  }
  if (kind === "test" || kind === "e1rm") {
    const s = strengthLine(d, c.metric!); if (!s) return null;
    return { ...base, target: s.best, targetLabel: `Je beste, ${n1(s.best)} ${s.unit}`, line: s.line, step: gymPlan(d).machines.find((x) => x.id === arg)?.now ?? "Een kleine stap zwaarder, met minder herhalingen", href: "/sportschool", hint: "Staat klaar achter Gym", status: `Nu ${n1(s.line.at(-1)!.value)}, je beste was ${n1(s.best)} ${s.unit}` };
  }
  if (kind === "cardio_min") {
    const cols = weeks(d, c, (from, to) => weekMinutes(d, from, to)), now = cols.filter((x) => x.value !== null).at(-1)!;
    return { ...base, target: d.aims.minutes, targetLabel: `Doel ${d.aims.minutes} min per week`, columns: [{ label: "Start", value: c.baseline ?? 0 }, ...cols], step: FITTER, href: "/hardlopen", hint: "Staat klaar achter Gym en Hardlopen", status: `Deze week ${now.value} van ${d.aims.minutes} min` };
  }
  if (kind === "vo2max") {
    const line = fitnessLine(d.activities, d.today), now = line.at(-1)?.value; if (!now) return null;
    const target = fitnessTarget(c.baseline ?? now, d.aims.vo2max);
    return { ...base, target, targetLabel: `Doel ${n1(target)}`, line, step: FITTER, href: "/hardlopen", hint: "Staat klaar achter Gym en Hardlopen", status: `VO2 max ${n1(now)}, doel ${n1(target)}` };
  }
  return null;
}
/** De eindstand na drie weken. Sets en minuten zijn het gemiddelde per week sinds je begon, de rest is de laatste meting. */
export function focusValue(d: CoachData, c: Chosen): number | null {
  const [kind, arg] = (c.metric ?? "").split(":"), n = Math.max(1, Math.round(diffDays(c.evaluateOn, c.startedOn) / 7));
  if (kind === "cardio_min") return Math.round(weekMinutes(d, c.startedOn, addDays(c.evaluateOn, -1)) / n);
  if (kind === "sets" && MUSCLE_IDS.includes(arg as MuscleId)) return round(weekSets(d, arg as MuscleId, c.startedOn, addDays(c.evaluateOn, -1)) / n);
  return c.metric ? (metric(d, c.metric)?.value ?? null) : null;
}

/** Hoe het afliep, in één regel. */
export function result(title: string, key: string | null, from: number | null, to: number | null): string {
  const kind = key?.split(":")[0], unit = kind === "sets" ? " sets per week" : kind === "test" || kind === "e1rm" ? " kg" : kind === "vo2max" ? " VO2 max" : kind === "cardio_min" ? " min per week" : "";
  return from === null || to === null ? `${title} is niet te beoordelen, er was geen nieuwe meting` : `${title} ging van ${n1(from)} naar ${n1(to)}${unit}`;
}

/* ----------------------------------------------------------------- Vragen */

export const ASK = [{ id: "genoeg", q: "Train ik genoeg?" }, { id: "sterker", q: "Word ik sterker?" }] as const;
export type AskId = (typeof ASK)[number]["id"];
export type Reply = { verdict: string; text: string };
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`), low = (m: MuscleId) => MUSCLE_LABEL[m].toLowerCase(), up = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Eén woord en één zin. Het beeld eronder doet de rest. Null als er te weinig gegevens zijn: dan staat de vraag er niet. */
export function reply(id: AskId, d: CoachData): Reply | null {
  if (id === "genoeg") {
    const { counted, muscles } = muscleAttention(d.activities, d.lifts, d.today, d.aims.focus).strength, all = muscles.filter((m) => m.value || growing(d.aims.focus).includes(m.id)), fine = all.filter((m) => m.level >= 1), less = all.filter((m) => m.level < 1).sort((a, b) => a.level - b.level);
    if (counted < 2) return null;
    const mean = all.reduce((n, m) => n + m.level, 0) / all.length;
    return { verdict: !less.length ? "Ja" : mean >= 0.6 ? "Bijna" : "Nog niet", text: !less.length ? "Alle spieren die je traint krijgen genoeg sets." : `${fine.length ? `${up(and(fine.slice(0, 3).map((m) => low(m.id))))} wel. ` : ""}Het minst: ${and(less.slice(0, 2).map((m) => low(m.id)))}.` };
  }
  // Je armen en schouders tellen mee zodra er een verschil te zien is.
  const { arms, machines } = strengthRows(d), mine = arms.flatMap((a) => a.trend ?? []), t = [...mine, ...machines].filter((x) => x.change !== null), fresh = mine.length > 0 && mine.every((x) => x.change === null), more = t.filter((x) => x.change! >= 0.03).length, less = t.filter((x) => x.change! <= -0.03).length;
  if (!t.length) return null;
  return { verdict: more >= t.length / 2 && more > less ? "Ja" : more > less ? "Een beetje" : less > more ? "Nu niet" : "Je blijft gelijk", text: `${more} van ${t.length} ${mine.some((x) => x.change !== null) ? "oefeningen sterker dan eerst" : "apparaten sterker dan drie maanden geleden"}${less ? `, ${less} minder` : ""}.${fresh ? " Je armen en schouders volg je pas net." : ""}` };
}
