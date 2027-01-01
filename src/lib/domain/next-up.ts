import { addDays, diffDays } from "./dates";
import type { CoachData } from "./insights";
import { tipsFor } from "./sport-tip";
import { CARDIO_MIN_S, type WeekGoal } from "./week-goal";

/** Wat je de eerstvolgende keer het beste kunt doen. De reden is een feit uit je eigen gegevens, nooit een aansporing. */
type NextUp = { key: "gym" | "run"; reason: string };

/** Eén rustige loop per week. De andere cardio doe je na je kracht in de gym. */
const RUNS = 1;
const ago = (n: number) => (n === 0 ? "vandaag" : n === 1 ? "gisteren" : `${n} dagen geleden`);

/** Altijd precies één van de twee, ook als er deze week niets meer ontbreekt. */
export function nextUp(d: CoachData, goal: WeekGoal): NextUp {
  const acts = d.activities.filter((a) => a.date <= d.today), days = (key: NextUp["key"]) => [...new Set(acts.filter((a) => (key === "gym" ? a.category === "strength" : a.category === "run" && a.durationS >= CARDIO_MIN_S)).map((a) => a.date))].sort().reverse();
  const gym = days("gym"), run = days("run"), since = (x: string[]) => (x.length ? diffDays(d.today, x[0]) : Infinity), week = (x: string[]) => x.filter((y) => y > addDays(d.today, -7)).length;
  const reason = (key: NextUp["key"]) => { const n = since(key === "gym" ? gym : run); return n === Infinity ? (key === "gym" ? "Je hebt nog geen krachttraining in Movara staan" : "Je hebt nog geen loop in Movara staan") : `Je laatste ${key === "gym" ? "keer kracht was" : "loop was"} ${ago(n)}`; };
  const pick = (key: NextUp["key"], why = reason(key)): NextUp => ({ key, reason: why });
  if (!gym.length && !run.length) return pick("gym");
  if (tipsFor(d, "run").some((t) => t.key === "run_less")) return pick("gym", "Je liep de laatste tijd ineens veel meer");
  // Je spieren hebben na kracht een dag nodig, dus dan eerst lopen, ook als er nog een keer gym ontbreekt.
  if (since(gym) <= 1 && since(run) > 0) return pick("run", `Je was ${ago(since(gym))} in de gym`);
  const noGym = week(gym) < goal.strength, noRun = week(run) < RUNS;
  if (noGym !== noRun) return pick(noGym ? "gym" : "run");
  return pick(since(run) > since(gym) ? "run" : "gym");
}
