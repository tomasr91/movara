import type { IncomingActivity } from "@/server/activities";
import { zonedToUtc } from "./dates";
import type { Obj } from "./garmin-parse";
import { sportSlug } from "./track-file";
import type { MuscleId } from "./types";

/**
 * Trainingen uit de app van EGYM (COMMIT). Er is geen officiële beschrijving van de antwoorden, dus wat ontbreekt of
 * onbekend is valt af. Wat EGYM zelf uit een andere app haalde, slaan we over: dat komt al via Garmin binnen.
 */
export type Machine = { slug: string } | { slug: string; name: string; primary: MuscleId[]; secondary: MuscleId[] };
export type IncomingSession = {
  externalId: string; title: string; startedAt: Date; durationS: number; calories: number | null;
  exercises: { machine: Machine; sets: { weightKg: number; reps: number }[] }[]; raw: unknown;
};

const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** Een waarde staat als { value, unit } of los in het antwoord. */
function amount(v: unknown): { n: number; unit: string } | null {
  const o = obj(v), n = typeof v === "number" ? v : o.value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? { n, unit: String(o.unit ?? "").toLowerCase() } : null;
}
const kilos = (v: unknown) => { const a = amount(v); return a ? Math.round((/lb|pound/.test(a.unit) ? a.n * 0.45359237 : a.n) * 4) / 4 : 0; };
const seconds = (v: unknown) => { const a = amount(v); return a ? Math.round(/^(ms|milli)/.test(a.unit) ? a.n / 1000 : /^min/.test(a.unit) ? a.n * 60 : /^h/.test(a.unit) ? a.n * 3600 : a.n) : 0; };
const meters = (v: unknown) => { const a = amount(v); return a && a.n > 0 ? Math.round(/^(km|kilom)/.test(a.unit) ? a.n * 1000 : /^mi/.test(a.unit) ? a.n * 1609.344 : a.n) : null; };

function time(v: unknown, zone: string): number | null {
  const t = text(v);
  if (!t || t.startsWith("1970-")) return null;
  if (/(Z|[+-]\d\d:?\d\d)$/.test(t)) return Date.parse(t) || null;
  const m = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)/.exec(t);
  try { return m ? zonedToUtc(m[1], m[2], zone).getTime() || null : null; } catch { return null; }
}

const own = (slug: string, name: string, primary: MuscleId[], secondary: MuscleId[] = []): Machine => ({ slug: `commit-${slug}`, name, primary, secondary });
/** De eerste regel die past telt. Alleen oefeningen op een apparaat vallen samen met de bibliotheek; de gewichten zijn anders niet vergelijkbaar. */
const MACHINES: [RegExp, Machine][] = [
  [/reverse (butterfly|fly)|(butterfly|fly) reverse/, own("reverse-fly", "Reverse fly (machine)", ["shoulders"], ["back"])],
  [/butterfly|pec ?deck|chest fly/, { slug: "pec-deck" }],
  [/leg ?press|beinpresse|beenpers/, { slug: "leg-press" }],
  [/leg ?ext|beinstrecker/, { slug: "leg-extension" }],
  [/lying leg ?curl/, { slug: "lying-leg-curl" }],
  [/leg ?curl|beinbeuger/, { slug: "seated-leg-curl" }],
  [/chest ?press|brustpresse|borstpers/, { slug: "chest-press-machine" }],
  [/shoulder ?press|schulterpresse|schouderpers/, { slug: "shoulder-press-machine" }],
  [/lat ?pull|latzug/, { slug: "lat-pulldown" }],
  [/seated row|ruderzug|low row/, own("seated-row", "Seated row (machine)", ["back"], ["biceps"])],
  [/adduct/, own("hip-adduction", "Hip adduction", [])],
  [/abduct/, { slug: "hip-abduction" }],
  [/abdominal|ab ?crunch|bauch/, own("abdominal-crunch", "Abdominal crunch (machine)", ["abs"])],
  [/rotary|rotation|rotator|torso/, own("rotary-torso", "Rotary torso", ["abs"])],
  [/lateral flexion|seitbeuger|side bend/, own("lateral-flexion", "Lateral flexion (machine)", ["abs"])],
  [/back ?ext|r(ü|ue)ckenstrecker|lower back/, own("back-extension", "Back extension (machine)", ["lower_back"], ["glutes"])],
  [/bi[cz]eps/, own("biceps-curl", "Biceps curl (machine)", ["biceps"])],
  [/tri[cz]eps/, own("triceps-press", "Triceps press (machine)", ["triceps"])],
  [/hip ?thrust|glut/, own("hip-thrust", "Hip thrust (machine)", ["glutes"], ["hamstrings"])],
  [/squat|kniebeuge/, own("squat", "Squat (machine)", ["quads", "glutes"], ["hamstrings"])],
  [/seated calf/, { slug: "seated-calf-raise" }],
  [/calf|wade/, own("calf", "Calf press (machine)", ["calves"])],
  [/lateral raise|seitheben/, own("lateral-raise", "Lateral raise (machine)", ["shoulders"])],
];
/** Apparaten die niet in de bibliotheek staan, met hun spiergroepen. */
export const OWN_MACHINES = MACHINES.flatMap(([, m]) => ("name" in m ? [m] : []));
export function machine(label: string): Machine {
  const name = label.replace(/^egym\s+/i, "").trim().slice(0, 60), key = name.toLowerCase();
  // Met losse gewichten is het een andere oefening dan op het apparaat.
  const free = /barbell|dumbbell|kettlebell|langhantel|kurzhantel|halter|bodyweight|cable|kabel/.test(key);
  return (!free && MACHINES.find(([re]) => re.test(key))?.[1]) || own(key.normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "onbekend", name || "Onbekende oefening", []);
}

export type IncomingTest = { machine: Machine; at: Date; kg: number };
/** Een krachtmeting van een apparaat. Waarden die iemand zelf invulde of die ergens anders vandaan komen vallen af. */
export function parseTest(m: Obj): IncomingTest | null {
  const label = text(obj(m.exercise).label), at = time(m.createdAt, text(m.timezone) ?? "UTC"), kg = kilos(m.strength);
  return label && at !== null && kg > 0 && m.source === "fitness_machine" ? { machine: machine(label), at: new Date(at), kg } : null;
}

const MAX = 4 * 3600, PER_SET = 75;
export function parseCommit(w: Obj): { session: IncomingSession | null; cardio: IncomingActivity[] } {
  const none = { session: null, cardio: [] }, code = text(w.code), zone = text(w.timezone) ?? "Europe/Amsterdam", end = time(w.completedAt, zone) ?? time(w.createdAt, zone);
  if (!code || !end) return none;
  const exercises = list(w.exercises).filter((e) => obj(e.source).code !== "connected_app").map((e, i) => {
    const a = obj(e.attributes), sets = list(a.sets_of_reps_and_weight_or_duration_and_weight).map((x) => ({ reps: Math.round(amount(x.reps)?.n ?? 0), weightKg: kilos(x.weight) })).filter((x) => x.reps > 0 && x.reps <= 500 && x.weightKg <= 1000);
    return { i, e, a, sets, label: text(e.name) ?? "", end: time(e.completedAt, zone), kcal: amount(a.calories)?.n ?? 0 };
  });

  const lifts = exercises.filter((x) => x.sets.length && x.label).sort((x, y) => (x.end ?? 0) - (y.end ?? 0) || x.i - y.i);
  let session: IncomingSession | null = null;
  if (lifts.length) {
    // EGYM geeft geen begintijd. De duur is een schatting: van het eerste tot het laatste krachtapparaat (cardio telt apart), en minstens de tijd voor alle sets.
    const n = lifts.reduce((t, x) => t + x.sets.length, 0), ends = lifts.map((x) => x.end).filter((x): x is number => x !== null), last = ends.length ? Math.max(...ends) : end, first = ends.length ? Math.min(...ends) - PER_SET * 1000 : last;
    const durationS = Math.min(MAX, Math.max(60, n * PER_SET, Math.round((last - first) / 1000))), kcal = Math.round(lifts.reduce((t, x) => t + x.kcal, 0));
    const by = new Map<string, IncomingSession["exercises"][number]>();
    for (const x of lifts) { const m = machine(x.label), at = by.get(m.slug); if (at) at.sets.push(...x.sets); else by.set(m.slug, { machine: m, sets: [...x.sets] }); }
    session = { externalId: code, title: (text(w.workoutPlanLabel) ?? "COMMIT-training").slice(0, 80), startedAt: new Date(last - durationS * 1000), durationS, calories: kcal || null, exercises: [...by.values()], raw: w };
  }

  const cardio = exercises.filter((x) => !x.sets.length).flatMap((x): IncomingActivity[] => {
    const durationS = seconds(x.a.duration), distanceM = meters(x.a.distance), hr = amount(x.a.average_heart_rate)?.n ?? 0;
    if (durationS < 60 || durationS > 172_800) return [];
    const key = x.label.toLowerCase(), pace = distanceM ? distanceM / durationS : 0;
    const typeSlug = /treadmill|loopband|laufband/.test(key) ? (pace > 0 && pace < 1.9 ? "wandelen" : "hardlopen") : /ergometer/.test(key) && !/row|ruder|cross/.test(key) ? "fietsen" : /cross|ellip|stair|step|row|ruder|roei/.test(key) ? "overig" : sportSlug(key);
    return [{ externalId: `${code}:${text(x.e.code) ?? x.i}`, typeSlug, title: x.label.slice(0, 120) || null, startedAt: new Date((x.end ?? end) - durationS * 1000), durationS, distanceM: distanceM && distanceM <= 1_000_000 ? distanceM : null, avgHr: hr >= 25 && hr <= 250 ? Math.round(hr) : null, maxHr: null, calories: x.kcal ? Math.round(x.kcal) : null, elevationM: null, raw: x.e }];
  });
  return { session, cardio };
}
