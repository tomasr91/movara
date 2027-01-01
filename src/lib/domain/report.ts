import { clock, dateLong, dec, duration, kg, km } from "@/lib/format";
import { zoneShare } from "./fitness";
import { analyse, type CoachData } from "./insights";
import { runPlan } from "./plan";
import { addDays, diffDays } from "./dates";
import { asOf, followed, tipsFor, type SportTip } from "./sport-tip";
import { workSets } from "./strength";
import { CATEGORY_LABEL, type ActivityRow, type LiftSession } from "./types";
import { CARDIO_MIN_S } from "./week-goal";

/** Kracht met sets, of minstens een kwartier cardio. */
export type Part = "strength" | "cardio";
export type Report = {
  date: string; title: string; parts: Part[];
  /** Wat je deed, met daaronder hoe dat was tegenover de vorige keer. */
  results: { part: Part; label: string; value: string; notes: string[] }[];
  won: SportTip[]; next: SportTip[]; /** Vanaf welke dag je weer kunt lopen. */ runFrom: string | null;
};

const name = (n: string) => n.replace(/ \(machine\)$/, "");
const plural = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const best = (l: LiftSession) => { const s = workSets(l), weight = Math.max(0, ...s.map((x) => x.weightKg)); return { weight, reps: Math.max(0, ...s.filter((x) => x.weightKg === weight).map((x) => x.reps)) }; };

function strength(d: CoachData, date: string): Report["results"][number] | null {
  const day = d.lifts.filter((l) => l.date === date && workSets(l).length);
  // Alleen losse sets is geen training, dus daar hoort geen verslag bij. Op een dag met training horen ze er gewoon bij.
  if (day.every((l) => l.loose)) return null;
  const compared = day.flatMap((l) => {
    const old = d.lifts.filter((x) => x.exerciseId === l.exerciseId && x.date < date && workSets(x).length).sort((a, b) => b.date.localeCompare(a.date))[0];
    return old && !l.bodyweight ? [{ name: name(l.exerciseName), now: best(l), old: best(old) }] : [];
  });
  // Meer betekent: zwaarder zonder herhalingen in te leveren, of meer herhalingen met hetzelfde gewicht of zwaarder.
  const more = compared.filter(({ now, old }) => (now.weight > old.weight && now.reps >= old.reps) || (now.weight >= old.weight && now.reps > old.reps)).sort((a, b) => b.now.weight / b.old.weight - a.now.weight / a.old.weight);
  const tests = d.tests.filter((t) => t.date === date).flatMap((t) => { const old = d.tests.filter((x) => x.exerciseId === t.exerciseId && x.date < date).sort((a, b) => b.date.localeCompare(a.date))[0]; return old ? [{ name: name(t.exerciseName), now: t.kg, change: t.kg - old.kg }] : []; }).sort((a, b) => b.change / b.now - a.change / a.now);
  const notes = [
    ...more.slice(0, 3).map((x) => `${x.name}: ${x.now.reps} keer ${kg(x.now.weight)}, vorige keer ${x.old.reps} keer ${kg(x.old.weight)}`),
    ...tests.slice(0, 3).map((t) => `Krachtmeting ${t.name.toLowerCase()}: ${kg(t.now)}${Math.abs(t.change) < 0.5 ? ", gelijk aan vorige keer" : `, ${kg(Math.abs(t.change))} ${t.change > 0 ? "meer" : "minder"} dan vorige keer`}`),
  ];
  return { part: "strength", label: "Kracht", value: `${plural(day.length, "oefening", "oefeningen")}, ${plural(day.reduce((n, l) => n + workSets(l).length, 0), "set", "sets")}`, notes: notes.length ? notes : compared.length ? ["Nergens zwaarder dan de vorige keer"] : [] };
}

function cardio(a: ActivityRow, d: CoachData): Report["results"][number] {
  const old = d.activities.filter((x) => x.category === a.category && x.date < a.date && diffDays(a.date, x.date) <= 90 && x.distanceM && x.durationS >= 300).sort((x, y) => y.startedAt.localeCompare(x.startedAt))[0], run = a.category === "run";
  const speed = (x: ActivityRow) => (x.distanceM ? (run ? `${clock(x.durationS / (x.distanceM / 1000))} per kilometer` : `${dec((x.distanceM / x.durationS) * 3.6)} km/u`) : null), now = ["run", "ride", "walk"].includes(a.category) ? speed(a) : null, zones = zoneShare([a]);
  return {
    part: "cardio", label: CATEGORY_LABEL[a.category] === "Overig" ? (a.title ?? a.typeName) : CATEGORY_LABEL[a.category], value: `${a.distanceM ? `${km(a.distanceM)} in ` : ""}${duration(a.durationS)}`,
    notes: [a.gpsOff ? "Gps werkte niet goed, dus afstand en tempo tellen niet mee" : null, now && `${now}${old ? `, vorige keer ${speed(old)}` : ""}`, zones ? `Hartslag gemiddeld ${a.avgHr ?? "onbekend"}, ${Math.round((1 - zones.above) * 100)}% van de tijd rustig` : a.avgHr ? `Hartslag gemiddeld ${a.avgHr}` : null, a.vo2max ? `VO2 max ${dec(a.vo2max)}` : null].filter((x) => x !== null),
  };
}

/** Kort verslag van één dag: wat je deed, wat er lukte en waar je de volgende keer op let. Kijkt alleen naar wat er toen al was. */
export function trainingReport(all: CoachData, date: string): Report | null {
  const d = asOf(all, date), acts = d.activities.filter((a) => a.date === date && a.category !== "strength").sort((a, b) => b.durationS - a.durationS), lift = strength(d, date);
  const enough = acts.reduce((n, a) => n + a.durationS, 0) >= CARDIO_MIN_S, parts: Part[] = [...(lift ? ["strength" as const] : []), ...(enough ? ["cardio" as const] : [])];
  if (!parts.length) return null;
  const main = acts[0]?.category, kind = main === "run" || main === "ride" ? main : "other", yesterday = asOf(all, addDays(date, -1)), plan = (x: CoachData) => runPlan(x, analyse(x)), told = plan(yesterday), run = plan(d), keys = (p: typeof run) => [p.today, ...p.later].map((t) => t.key);
  // Alleen een tip die ook echt op je scherm stond is er een om op te volgen.
  const won = followed(all, date).filter((t) => !t.key.startsWith("won:run_") || keys(told).includes(t.key.slice(4))).slice(0, 2);
  // Een verslag gaat over hoe je de volgende keer traint. Dat je vaker moet gaan, hoort daar niet in.
  const s = lift ? tipsFor(d, "strength") : [], c = enough ? kind === "run" ? [run.today] : tipsFor(d, kind).filter((t) => t.key !== "run_start" && (!t.key.startsWith("run_") || keys(run).includes(t.key))) : [], next = lift && enough ? [s[0], c[0]] : [...s, ...c].slice(0, 2);
  return { date, title: lift && enough ? "Je krachttraining en cardio" : lift ? "Je krachttraining" : `Je ${acts.length === 1 && kind === "run" ? "loop" : acts.length === 1 && kind === "ride" ? "rit" : "cardio"}`, parts, results: [...(lift ? [lift] : []), ...acts.map((a) => cardio(a, d))], won, next: next.filter((t) => !!t), runFrom: run.from };
}

/** De tekst van de pushmelding. `part` als maar één deel van de dag nieuw is. */
export function reportPush(r: Report, part?: Part): { title: string; body: string } {
  const rows = r.results.filter((x) => !part || x.part === part), first = rows[0] ?? r.results[0];
  const next = (part === "cardio" && r.next.find((t) => /^(run|ride)_/.test(t.key))) || r.next[0];
  const good = r.won[0]?.title ?? first.notes[0];
  return { title: `Verslag van ${dateLong(r.date).split(" ")[0]}: ${first.label.toLowerCase()}`, body: [`${first.value}.`, good && `${good}.`, next && `Volgende keer: ${next.title[0].toLowerCase()}${next.title.slice(1)}${next.key.startsWith("run_") && r.runFrom ? `, vanaf ${dateLong(r.runFrom).split(" ")[0]}` : ""}.`].filter(Boolean).join("\n") };
}
