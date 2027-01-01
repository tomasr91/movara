import { dec } from "@/lib/format";
import { addDays, diffDays } from "./dates";
import type { CoachData } from "./insights";
import { tipsFor } from "./sport-tip";
import { GOAL_LABEL } from "./types";
import { CARDIO_MIN_S, type WeekGoal } from "./week-goal";

/** Wat je de eerstvolgende keer het beste kunt doen. De reden is een feit uit je eigen gegevens, nooit een aansporing. `helps` zegt bij welke van je doelen het helpt. */
type NextUp = { key: "gym" | "run"; reason: string; helps: string };

/** Eén rustige loop per week. De andere cardio doe je na je kracht in de gym. */
const RUNS = 1;
const ago = (n: number) => (n === 0 ? "vandaag" : n === 1 ? "gisteren" : `${n} dagen geleden`);

/** Kracht is er voor spier, een loop voor vet en conditie. Zonder zo'n doel telt je hoofddoel of je conditie. */
function helps(key: NextUp["key"], { aims, goal }: CoachData): string {
  if (key === "gym") return `Kracht brengt je dichter bij ${aims.body.muscle !== null ? `${dec(aims.body.muscle)} kg spier` : `je doel, ${GOAL_LABEL[goal].toLowerCase()}`}`;
  const to = [...(aims.body.fat !== null ? [`${dec(aims.body.fat)}% vet`] : []), ...(aims.vo2max !== null ? [`VO2 max ${dec(aims.vo2max)}`] : [])];
  return `Hardlopen brengt je dichter bij ${to.length ? to.join(" en ") : "een betere conditie"}`;
}

/** Altijd precies één van de twee, ook als er deze week niets meer ontbreekt. */
export function nextUp(d: CoachData, goal: WeekGoal): NextUp {
  const acts = d.activities.filter((a) => a.date <= d.today), days = (key: NextUp["key"]) => [...new Set(acts.filter((a) => (key === "gym" ? a.category === "strength" : a.category === "run" && a.durationS >= CARDIO_MIN_S)).map((a) => a.date))].sort().reverse();
  const gym = days("gym"), run = days("run"), since = (x: string[]) => (x.length ? diffDays(d.today, x[0]) : Infinity), week = (x: string[]) => x.filter((y) => y > addDays(d.today, -7)).length;
  const reason = (key: NextUp["key"]) => { const n = since(key === "gym" ? gym : run); return n === Infinity ? (key === "gym" ? "Je hebt nog geen krachttraining in Movara staan" : "Je hebt nog geen loop in Movara staan") : key === "gym" && n >= 2 ? `Je spieren hebben ${n} dagen rust gehad` : key === "gym" && since(run) === 0 ? "Je liep vandaag al" : `Je laatste ${key === "gym" ? "keer kracht was" : "loop was"} ${ago(n)}`; };
  const pick = (key: NextUp["key"], why = reason(key)): NextUp => ({ key, reason: why, helps: helps(key, d) });
  if (!gym.length && !run.length) return pick("gym");
  if (tipsFor(d, "run").some((t) => t.key === "run_less")) return pick("gym", "Je liep de laatste tijd ineens veel meer, dus je benen kunnen rust gebruiken");
  // Je spieren hebben na kracht een dag nodig, dus dan eerst lopen, ook als er nog een keer gym ontbreekt.
  if (since(gym) <= 1 && since(run) > 0) return pick("run", `Je was ${ago(since(gym))} in de gym, dus je spieren herstellen nog`);
  const noGym = week(gym) < goal.strength, noRun = week(run) < RUNS;
  if (noGym !== noRun) return pick(noGym ? "gym" : "run");
  return pick(since(run) > since(gym) ? "run" : "gym");
}
