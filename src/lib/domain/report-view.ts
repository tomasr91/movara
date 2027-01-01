import { clock, dec, km } from "@/lib/format";
import { diffDays } from "./dates";
import { specialFact, type Fact } from "./fact";
import { fitnessRuns, pacing, trusted } from "./fitness";
import { analyse, type CoachData } from "./insights";
import { cleanName } from "./loose-sets";
import { gymPlan, place, runPlan, type Move, type RunPlan } from "./plan";
import { trainingReport, type Report } from "./report";
import { REST_MS } from "./commit-parse";
import { runAnalysis, type RunAnalysis } from "./run-analysis";
import { asOf, tipsFor } from "./sport-tip";
import { workSets } from "./strength";
import type { ActivityRow, LiftSession } from "./types";

/** Het verslag als beeld: per apparaat vooruit, gelijk of terug, en per loop of rit hoe zwaar het was. De melding gebruikt de tekst uit `report.ts`. */
export type Trend = "up" | "same" | "down" | "new";
export type LiftRow = { slug: string; name: string; weight: number; reps: number; sets: number; trend: Trend; /** Verschil in kracht met de vorige keer, 0,1 is 10% sterker. */ change: number; /** Wat er veranderde: "+14 kg" of "+2 keer". */ delta: string | null };
export type StrengthView = { verdict: string; rows: LiftRow[]; up: number; same: number; down: number; sets: number };
export type Effort = { key: "easy" | "firm" | "hard"; label: string; seconds: number };
export type CardioView = { id: string; verdict: string; category: ActivityRow["category"]; icon: string; seconds: number; effort: Effort[]; stats: { label: string; value: string; delta?: string; better?: boolean }[]; splits: { km: number; pace: number }[]; gpsOff: boolean; /** Alleen bij een loop. */ analysis: RunAnalysis | null };
/** Eén blokje voor de volgende keer. De uitleg staat achter een tik. */
export type NextStep = { key: string; title: string; value: string | null; was: string | null; move: Move | "cardio"; slug: string | null; why: string; step: string | null };
type ReportView = { report: Report; strength: StrengthView | null; cardio: CardioView[]; next: NextStep[]; /** Je volgende loop, als je die dag liep. */ nextRun: RunPlan | null; /** Alleen als er echt iets bijzonders was, dus meestal null. */ fact: Fact | null; /** Je was net nog bezig, dus er kan nog iets bij komen. */ busy: boolean };

/** Kleiner verschil dan dit is gelijk. */
const SAME = 0.02;
const top = (l: LiftSession) => { const s = workSets(l), weight = Math.max(0, ...s.map((x) => x.weightKg)); return { weight, reps: Math.max(0, ...s.filter((x) => x.weightKg === weight).map((x) => x.reps)), sets: s.length }; };
/** Gewicht en herhalingen in één maat (Epley), zodat meer herhalingen ook als vooruitgang telt. Zonder gewicht tellen alleen de herhalingen. */
const power = (x: { weight: number; reps: number }) => (x.weight || 1) * (1 + x.reps / 30);
const signed = (n: number) => `${n > 0 ? "+" : "−"}${dec(Math.abs(n), 1)}`;

function strength(d: CoachData, date: string): StrengthView | null {
  const day = d.lifts.filter((l) => l.date === date && workSets(l).length);
  if (!day.length) return null;
  const by = new Map<string, LiftSession[]>();
  for (const l of day) by.set(l.exerciseId, [...(by.get(l.exerciseId) ?? []), l]);
  const rows = [...by.values()].map((same): LiftRow => {
    const l = same.reduce((a, b) => (power(top(b)) > power(top(a)) ? b : a)), now = top(l), prev = d.lifts.filter((x) => x.exerciseId === l.exerciseId && x.date < date && workSets(x).length).sort((a, b) => b.date.localeCompare(a.date))[0], old = prev && top(prev);
    const change = old ? power(now) / power(old) - 1 : 0, trend: Trend = !old ? "new" : change > SAME ? "up" : change < -SAME ? "down" : "same", kilos = old ? now.weight - old.weight : 0, reps = old ? now.reps - old.reps : 0;
    return { slug: l.exerciseSlug, name: cleanName(l.exerciseName), weight: now.weight, reps: now.reps, sets: same.reduce((n, x) => n + workSets(x).length, 0), trend, change, delta: trend === "up" || trend === "down" ? (kilos ? `${signed(kilos)} kg` : `${signed(reps)} keer`) : null };
  }).sort((a, b) => place(a.slug) - place(b.slug) || a.name.localeCompare(b.name));
  const count = (t: Trend) => rows.filter((r) => r.trend === t).length, up = count("up"), down = count("down");
  const verdict = rows.every((r) => r.trend === "new") ? "Je eerste keer" : up > down ? "Sterker dan vorige keer" : down > up ? "Iets minder dan vorige keer" : up ? "Wisselend, gemiddeld gelijk" : "Net zo sterk als vorige keer";
  return { verdict, rows, up, same: count("same"), down, sets: rows.reduce((n, r) => n + r.sets, 0) };
}

const NOUN: Partial<Record<ActivityRow["category"], string>> = { run: "loop", ride: "rit", walk: "wandeling" };
function cardio(raw: ActivityRow, d: CoachData): CardioView {
  const [a] = trusted([raw]), all = trusted(d.activities), run = a.category === "run", z = a.hrZones?.seconds.length === 5 ? a.hrZones.seconds : null, total = z?.reduce((x, y) => x + y, 0) ?? 0;
  const effort: Effort[] = z && total >= 300 ? [{ key: "easy", label: "Rustig", seconds: z[0] + z[1] }, { key: "firm", label: "Stevig", seconds: z[2] }, { key: "hard", label: "Zwaar", seconds: z[3] + z[4] }] : [];
  const part = (i: number) => effort[i].seconds / total, noun = NOUN[a.category] ?? "training";
  const verdict = !effort.length ? a.title && a.category === "other" ? a.title : a.typeName : `${part(0) >= 0.7 ? "Rustige" : part(2) >= 0.4 ? "Zware" : part(0) < 0.4 ? "Stevige" : "Gemengde"} ${noun}`;
  const old = all.filter((x) => x.category === a.category && x.startedAt < a.startedAt && diffDays(a.date, x.date) <= 90 && x.distanceM && x.durationS >= 300).sort((x, y) => y.startedAt.localeCompare(x.startedAt))[0];
  const pace = (x: ActivityRow) => x.durationS / (x.distanceM! / 1000), speed = (x: ActivityRow) => (x.distanceM! / x.durationS) * 3.6, stats: CardioView["stats"] = [];
  if (a.distanceM) stats.push({ label: "Afstand", value: km(a.distanceM) });
  if (a.distanceM && run) { const diff = old ? Math.round(pace(old) - pace(a)) : 0; stats.push({ label: "Per kilometer", value: clock(pace(a)), ...(Math.abs(diff) >= 5 && { delta: `${clock(Math.abs(diff))} ${diff > 0 ? "sneller" : "rustiger"}`, better: diff > 0 }) }); }
  else if (a.distanceM && ["ride", "walk"].includes(a.category)) stats.push({ label: "Snelheid", value: `${dec(speed(a))} km/u` });
  if (a.avgHr) stats.push({ label: "Hartslag", value: String(a.avgHr) });
  // Net als bij Conditie: pas na genoeg loops met goede gps, anders staat hier een cijfer dat Analyse nog niet vertrouwt.
  if (a.vo2max && fitnessRuns(d.activities, a.date).enough) { const last = d.activities.filter((x) => x.vo2max && x.startedAt < a.startedAt).sort((x, y) => y.startedAt.localeCompare(x.startedAt))[0], diff = last ? Math.round((a.vo2max - last.vo2max!) * 10) / 10 : 0; stats.push({ label: "VO2 max", value: dec(a.vo2max), ...(diff && { delta: signed(diff), better: diff > 0 }) }); }
  const full = (a.splits ?? []).filter((s) => s.km >= 0.99).map((s) => s.seconds / s.km);
  return { id: a.id, verdict, category: a.category, icon: a.icon, seconds: a.durationS, effort, stats: stats.slice(0, 4), splits: run && full.length >= 3 ? full.map((p, i) => ({ km: i + 1, pace: p })) : [], gpsOff: !!raw.gpsOff, analysis: run ? runAnalysis(a, d.activities, fitnessRuns(d.activities, a.date).count, d.aims.minutes, d.easyHr) : null };
}

/** Het belangrijkste eerst: wat lichter of zwaarder moet, dan een extra set. */
const ORDER: Move[] = ["lighter", "heavier", "more_sets"];
export function reportView(all: CoachData, date: string, now = Date.now()): ReportView | null {
  const report = trainingReport(all, date);
  if (!report) return null;
  const d = asOf(all, date), lifted = report.parts.includes("strength"), moved = report.parts.includes("cardio"), next: NextStep[] = [];
  const s = lifted ? strength(d, date) : null;
  // Deed je die extra set deze keer al, dan is hij geen tip meer.
  const did = (id: string, times: number) => (s?.rows.find((r) => r.slug === id)?.sets ?? 0) >= times;
  if (lifted) for (const m of gymPlan(d, [], [], Infinity).machines.filter((x) => x.move !== "same" && x.next && !(x.move === "more_sets" && did(x.id, x.times))).sort((a, b) => ORDER.indexOf(a.move) - ORDER.indexOf(b.move)).slice(0, moved ? 2 : 3)) next.push({ key: m.id, title: m.name, ...m.next!, move: m.move, slug: m.id, why: m.why, step: m.now });
  // Na een loop staat de volgende loop bovenaan. Hier dan alleen nog iets als je te snel begon of inzakte.
  const ran = moved ? d.activities.filter((a) => a.date === date && a.category === "run").sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] : undefined, uneven = ran && pacing(ran);
  const tip = ran ? (uneven && uneven.kind !== "fast_finish" ? tipsFor(d, "run").find((t) => t.key === "run_even") : undefined) : moved ? report.next.find((t) => /^(run|ride)_/.test(t.key)) : undefined;
  if (tip) next.push({ key: tip.key, title: tip.title, value: null, was: null, move: "cardio", slug: null, why: tip.why, step: tip.step });
  const end = Math.max(0, ...d.activities.filter((a) => a.date === date).map((a) => Date.parse(a.startedAt) + a.durationS * 1000));
  return { report, fact: specialFact(all, date), busy: now - end < REST_MS, strength: s, cardio: moved ? d.activities.filter((a) => a.date === date && a.category !== "strength").sort((a, b) => b.durationS - a.durationS).map((a) => cardio(a, d)) : [], next, nextRun: ran ? runPlan(d, analyse(d)) : null };
}
