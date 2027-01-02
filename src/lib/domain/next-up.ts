import { dateLong, dec } from "@/lib/format";
import { addDays, diffDays } from "./dates";
import type { CoachData } from "./insights";
import { kmh } from "./race";
import { rest, runRest, tipsFor, type Signal } from "./sport-tip";
import { GOAL_LABEL } from "./types";
import { CARDIO_MIN_S, type WeekGoal } from "./week-goal";

/** Wat je de eerstvolgende keer het beste kunt doen. De reden is een feit uit je eigen gegevens, nooit een aansporing. `helps` zegt bij welke van je doelen het helpt. */
type NextUp = { key: "gym" | "run"; reason: string; helps: string };

/** Eén rustige loop per week. De andere cardio doe je na je kracht in de gym. */
const RUNS = 1;
/** Met een loopdoel is elke cardio van je week een loop. */
export const runsOf = (d: CoachData, goal: WeekGoal) => (d.aims.race ? Math.max(RUNS, goal.cardio) : RUNS);
const ago = (n: number) => (n === 0 ? "vandaag" : n === 1 ? "gisteren" : `${n} dagen geleden`);

/** Kracht is er voor spier, een loop voor vet. Zonder zo'n doel telt je hoofddoel of je conditie. */
function helps(key: NextUp["key"], { aims, goal }: CoachData): string {
  if (key === "gym") return `Kracht brengt je dichter bij ${aims.body.muscle !== null ? `${dec(aims.body.muscle)} kg spier` : `je doel, ${GOAL_LABEL[goal].toLowerCase()}`}`;
  if (aims.race) return `Hardlopen brengt je dichter bij ${dec(aims.race.km)} km op ${dec(kmh(aims.race.pace))} km/u`;
  return `Hardlopen brengt je dichter bij ${aims.body.fat !== null ? `${dec(aims.body.fat)}% vet` : aims.body.weight !== null ? `${dec(aims.body.weight)} kg` : "een betere conditie"}`;
}

/** Altijd precies één van de twee, ook als er deze week niets meer ontbreekt. */
export function nextUp(d: CoachData, goal: WeekGoal): NextUp {
  const acts = d.activities.filter((a) => a.date <= d.today), days = (key: NextUp["key"]) => [...new Set(acts.filter((a) => (key === "gym" ? a.category === "strength" && !a.loose : a.category === "run" && a.durationS >= CARDIO_MIN_S)).map((a) => a.date))].sort().reverse();
  const gym = days("gym"), run = days("run"), since = (x: string[]) => (x.length ? diffDays(d.today, x[0]) : Infinity), week = (x: string[]) => x.filter((y) => y > addDays(d.today, -7)).length;
  const reason = (key: NextUp["key"]) => { const n = since(key === "gym" ? gym : run); return n === Infinity ? (key === "gym" ? "Je hebt nog geen krachttraining in Movara staan" : "Je hebt nog geen loop in Movara staan") : key === "gym" && n >= 2 ? `Je spieren hebben ${n} dagen rust gehad` : key === "gym" && since(run) === 0 ? "Je liep vandaag al" : `Je laatste ${key === "gym" ? "keer kracht was" : "loop was"} ${ago(n)}`; };
  const pick = (key: NextUp["key"], why = reason(key)): NextUp => ({ key, reason: why, helps: helps(key, d) });
  if (!gym.length && !run.length) return pick("gym");
  const legs = runRest(d);
  if ((legs?.sudden && d.today < legs.from) || tipsFor(d, "run").some((t) => t.key === "run_less")) return pick("gym", "Je liep de laatste tijd ineens veel meer, dus je benen kunnen rust gebruiken");
  // Je spieren hebben na kracht een dag nodig, dus dan eerst lopen, ook als er nog een keer gym ontbreekt.
  if (since(gym) <= 1 && since(run) > 0) return pick("run", `Je was ${ago(since(gym))} in de gym, dus je spieren herstellen nog`);
  const noGym = week(gym) < goal.strength, noRun = week(run) < runsOf(d, goal);
  if (noGym !== noRun) return pick(noGym ? "gym" : "run");
  return pick(since(run) > since(gym) ? "run" : "gym");
}

/** Vanaf zoveel dagen sport achter elkaar is een rustdag beter dan nog een training. */
const STREAK = 4;
/** Waarom je nu beter kunt wachten met deze training, en wanneer het wel kan. Leeg als er niets tegen is. Zelf toegevoegde sets tellen niet. */
export function holdOff(d: CoachData, key: NextUp["key"], signals: Signal[] = []): string | null {
  const acts = d.activities.filter((a) => a.date <= d.today && !a.loose && a.category !== "walk" && (a.category === "strength" || a.durationS >= CARDIO_MIN_S)), on = (n: number, category?: string) => acts.some((a) => a.date === addDays(d.today, -n) && (!category || a.category === category));
  let streak = 0; for (let n = on(0) ? 0 : 1; on(n); n++) streak++;
  if (key === "gym" && on(0, "strength")) return "Je deed vandaag al kracht. Je spieren groeien juist in de rust erna, dus overmorgen is beter";
  if (key === "gym" && on(1, "strength")) return "Je was gisteren in de gym. Je spieren herstellen nog, dus morgen is beter";
  const legs = key === "run" ? runRest(d) : null;
  if (legs?.sudden && d.today < legs.from) return `Je liep in een week ineens veel meer dan je gewend was. Je kuiten en pezen hebben twee dagen rust nodig, dus vanaf ${dateLong(legs.from)} is beter`;
  if (key === "run" && (on(0, "run") || on(1, "run"))) return `Je liep ${on(0, "run") ? "vandaag al" : "gisteren"}. Je kuiten en pezen hebben een dag rust nodig, dus ${on(0, "run") ? "overmorgen" : "morgen"} is beter`;
  if (streak >= STREAK) return `Je sportte ${streak} dagen achter elkaar. Een rustdag levert je nu meer op, dus ${on(0) ? "overmorgen" : "morgen"} is beter`;
  if (key === "gym" && on(0, "run")) return "Je liep vandaag al. Je benen zijn nog moe, dus morgen is beter";
  if (key === "run" && on(0, "strength")) return "Je deed vandaag al kracht. Met frissere benen loopt het makkelijker, dus morgen is beter";
  const s = signals.find(rest);
  return s && (on(0) || on(1)) ? `${s.observation.replace(/\.$/, "")}. Neem eerst een rustdag` : null;
}
