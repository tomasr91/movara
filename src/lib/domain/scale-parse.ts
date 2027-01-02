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

/** Wie er op de weegschaal staan, als twee mensen er één delen: `inbox/weegschaal-delen.json` in de privé-repo. `folder` is de map in personen/, leeg voor de hoofdmap. */
export type ScaleShare = { me: number; others: { folder: string; kg: number }[] };
export function toShare(v: unknown): ScaleShare | null {
  const o = v as { me?: unknown; others?: unknown } | null, me = within(o?.me, 25, 350);
  const others = (Array.isArray(o?.others) ? (o.others as Obj[]) : []).flatMap((x) => { const kg = within(x?.kg, 25, 350); return kg !== null && typeof x.folder === "string" && /^[\w-]*$/.test(x.folder) ? [{ folder: x.folder, kg }] : []; });
  return me !== null && others.length ? { me, others } : null;
}
/** Ligt een meting bijna even dicht bij twee mensen, dan telt hij bij niemand mee: liever een gat dan andermans gewicht. */
const SURE_KG = 2;
/**
 * Verdeelt metingen over de mensen die de weegschaal delen, want Health Connect bewaart niet van wie een meting is. Elke meting hoort bij
 * wie er het laatst het dichtst bij zat. Zo schuift de grens mee als iemand langzaam af- of aankomt.
 */
export function shareWeights(rows: Obj[], share: ScaleShare): { mine: Obj[]; theirs: Obj[]; unsure: number } {
  const last = [share.me, ...share.others.map((o) => o.kg)], mine: Obj[] = [], theirs: Obj[] = [], seen = new Set<string>();
  let unsure = 0;
  for (const o of rows.filter((x) => within(x.kg, 25, 350) !== null && !Number.isNaN(Date.parse(String(x.at)))).sort((a, b) => Date.parse(String(a.at)) - Date.parse(String(b.at)))) {
    const kg = o.kg as number, key = `${Date.parse(String(o.at))}:${kg}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const [a, b] = last.map((w, i) => ({ i, far: Math.abs(w - kg) })).sort((x, y) => x.far - y.far);
    if (b.far - a.far < SURE_KG) { unsure++; continue; }
    last[a.i] = kg; (a.i ? theirs : mine).push(o);
  }
  return { mine, theirs, unsure };
}
