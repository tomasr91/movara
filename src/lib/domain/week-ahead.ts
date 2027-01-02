import { moments, PLACES, type Place } from "./activity-stats";
import { addDays, diffDays } from "./dates";
import { analyse, type CoachData } from "./insights";
import { holdOff, nextUp, runsOf } from "./next-up";
import type { ActivityRow } from "./types";
import { CARDIO_MIN_S, type WeekGoal } from "./week-goal";

export type PastDay = { date: string; place: Place | null };
export type NextDay = { date: string; key: "gym" | "run" | null };
/** Zeven dagen terug en zeven vooruit, zonder dag dubbel: vandaag hoort bij wat je deed zodra je gesport hebt, en anders bij wat komt. */
export type CoachWeek = { back: PastDay[]; ahead: NextDay[] };

const DAYS = 7, TYPICAL_S = 40 * 60;
const planned = (key: "gym" | "run", date: string) => ({ id: `plan${date}`, date, startedAt: `${date}T12:00:00Z`, category: key === "gym" ? "strength" : "run", durationS: TYPICAL_S, distanceM: null, source: "manual" }) as ActivityRow;

/** Wat je deed en wat er logisch op volgt. Vooruit loopt dag voor dag langs dezelfde regels als Home, Gym en Hardlopen (`nextUp` en `holdOff`), alsof je elke voorgestelde training doet. */
export function coachWeek(d: CoachData, goal: WeekGoal): CoachWeek {
  const sport = moments(d.activities.filter((a) => a.date <= d.today && a.category !== "walk")).filter((m) => m.place !== "cardio" || m.durationS >= CARDIO_MIN_S), on = (date: string) => sport.filter((m) => m.date === date);
  const from = on(d.today).length ? 1 : 0, signals = analyse(d);
  const back = Array.from({ length: DAYS }, (_, i) => { const date = addDays(d.today, from - DAYS + i), places = on(date).map((m) => m.place); return { date, place: places.length > 1 && places.includes("cardio") && places.includes("gym") ? "gymCardio" as const : PLACES.find((p) => places.includes(p)) ?? null }; });
  const left = { gym: goal.strength, run: runsOf(d, goal) }, gap = { gym: Math.floor(DAYS / (left.gym || 1)), run: Math.floor(DAYS / left.run) }, last: { gym?: string; run?: string } = {};
  let acts = d.activities;
  const ahead = Array.from({ length: DAYS }, (_, i): NextDay => {
    const date = addDays(d.today, from + i), then = { ...d, today: date, activities: acts }, first = nextUp(then, goal).key;
    // Een signaal over je rust zegt iets over nu, niet over volgende week.
    const key = ([first, first === "gym" ? "run" : "gym"] as const).find((k) => left[k] > 0 && (!last[k] || diffDays(date, last[k]) >= gap[k]) && !holdOff(then, k, from + i < 2 ? signals : [])) ?? null;
    if (key) { left[key]--; last[key] = date; acts = [...acts, planned(key, date)]; }
    return { date, key };
  });
  return { back, ahead };
}
