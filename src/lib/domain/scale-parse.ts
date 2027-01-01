import { isDay } from "./dates";
import type { Obj } from "./garmin-parse";

/** Wat een weegschaal naast het gewicht schat. Massa in kilo's, rustverbranding in kcal per dag. */
export type ScaleExtras = { fatPct: number | null; leanKg: number | null; boneKg: number | null; waterKg: number | null; bmrKcal: number | null };
export type ScaleDay = { date: string; kg: number } & ScaleExtras;
const within = (v: unknown, min: number, max: number) => (typeof v === "number" && v >= min && v <= max ? v : null);

/**
 * Per dag één gewicht: de eerste meting die ook vet geeft, anders de eerste. 's Ochtends wegen is het best te vergelijken.
 * `days` is wat na `after` kwam, zodat een weggehaald gewicht wegblijft. `seen` zijn de dagen van daarvoor: daar mag alleen
 * nog bij wat ontbrak, zoals na een hulpapp die meer leest.
 */
export function toWeights(rows: Obj[], after = 0): { days: ScaleDay[]; seen: ScaleDay[]; last: number } {
  const all = rows.flatMap((o) => {
    const at = Date.parse(String(o.at)), date = String(o.day), kg = within(o.kg, 25, 350);
    return Number.isNaN(at) || !isDay(date) || kg === null ? [] : [{ at, day: { date, kg, fatPct: within(o.fat, 2, 75), leanKg: within(o.lean, 10, kg), boneKg: within(o.bone, 0.3, 15), waterKg: within(o.water, 5, kg), bmrKcal: within(o.bmr, 400, 6000) } }];
  }).sort((a, b) => a.at - b.at);
  const pick = (list: typeof all) => { const days = new Map<string, ScaleDay>(); for (const { day } of list) if (!days.has(day.date) || (days.get(day.date)!.fatPct === null && day.fatPct !== null)) days.set(day.date, day); return [...days.values()]; };
  return { days: pick(all.filter((x) => x.at > after)), seen: pick(all.filter((x) => x.at <= after)), last: Math.max(after, all.at(-1)?.at ?? 0) };
}
