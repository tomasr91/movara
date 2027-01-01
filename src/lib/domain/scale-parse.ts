import { isDay } from "./dates";
import type { Obj } from "./garmin-parse";

export type ScaleDay = { date: string; kg: number; fatPct: number | null };
const within = (v: unknown, min: number, max: number) => (typeof v === "number" && v >= min && v <= max ? v : null);

/** Per dag één gewicht: de eerste meting die ook vet geeft, anders de eerste. 's Ochtends wegen is het best te vergelijken. `after` slaat over wat al eens is ingelezen, zodat een weggehaald gewicht wegblijft. */
export function toWeights(rows: Obj[], after = 0): { days: ScaleDay[]; last: number } {
  const all = rows.flatMap((o) => { const at = Date.parse(String(o.at)), date = String(o.day), kg = within(o.kg, 25, 350); return Number.isNaN(at) || !isDay(date) || kg === null ? [] : [{ at, date, kg, fatPct: within(o.fat, 2, 75) }]; }).sort((a, b) => a.at - b.at);
  const days = new Map<string, ScaleDay>();
  for (const { at, date, kg, fatPct } of all) if (at > after && (!days.has(date) || (days.get(date)!.fatPct === null && fatPct !== null))) days.set(date, { date, kg, fatPct });
  return { days: [...days.values()], last: Math.max(after, all.at(-1)?.at ?? 0) };
}
