import type { IncomingActivity } from "@/server/activities";
import { addDays } from "./dates";
import { sportSlug } from "./track-file";

/** Garmin documenteert de veldnamen niet. Ontbreekt iets, dan blijft het leeg of valt de regel af. */
export type Obj = Record<string, unknown>;
const n = (o: Obj, ...keys: string[]) => { for (const k of keys) if (typeof o[k] === "number" && Number.isFinite(o[k])) return o[k] as number; return null; };
const heart = (v: number | null) => (v !== null && v >= 25 && v <= 250 ? Math.round(v) : null);

type Detail = { splits?: { km: number; seconds: number; hr?: number }[]; vo2?: number | null; gps?: { missing: number; jumps: number } | null; beats?: { from: number; seconds: number[] } | null };
/** Alleen bij hardlopen gebruikt. Twee minuten zonder plek, of een paar onmogelijke sprongen: dan zijn afstand en tempo te onzeker om op te bouwen. */
export const gpsOff = (d?: Detail) => !!d?.gps && (d.gps.missing >= 120 || d.gps.jumps >= 5);
/** De bovengrens van zone 2 voor hardlopen, of anders van de algemene zones. */
export function easyHr(zones: Obj[]): number | undefined {
  const z = zones.find((x) => x.sport === "RUNNING") ?? zones.find((x) => x.sport === "DEFAULT") ?? zones[0], floor = z && heart(n(z, "zone3Floor"));
  return floor ? floor - 1 : undefined;
}
/** Rusthartslag telt alleen in weken waarin je het horloge bijna elke dag droeg. Van één dag rond een training is hij te hoog. */
export function toRest(rest: Obj): { date: string; restingHr: number }[] {
  const days = Object.entries(rest).flatMap(([date, v]) => { const hr = typeof v === "number" ? heart(v) : null; return hr && /^\d{4}-\d{2}-\d{2}$/.test(date) ? [{ date, restingHr: hr }] : []; }), known = new Set(days.map((d) => d.date));
  return days.filter((d) => Array.from({ length: 7 }, (_, i) => addDays(d.date, -i)).filter((x) => known.has(x)).length >= 5);
}
/** `detail` komt uit het bestand van het horloge. */
export function toActivity(o: Obj, detail?: Detail, easy?: number): IncomingActivity | null {
  const id = o.activityId, start = String(o.startTimeGMT ?? ""), dur = n(o, "duration", "elapsedDuration", "movingDuration");
  const startedAt = new Date(/Z$|[+-]\d\d:?\d\d$/.test(start) ? start : `${start.replace(" ", "T")}Z`);
  if (!id || Number.isNaN(startedAt.getTime()) || !dur || dur < 1) return null;
  const type = o.activityType as Obj | string | undefined, key = typeof type === "string" ? type : String(type?.typeKey ?? "");
  const meters = n(o, "distance"), calories = n(o, "calories"), up = n(o, "elevationGain");
  const zones = [1, 2, 3, 4, 5].map((i) => Math.round(n(o, `hrTimeInZone_${i}`) ?? 0)), vo2 = n(o, "vO2MaxValue"), run = /run/.test(key);
  return {
    externalId: String(id), typeSlug: sportSlug(key), title: typeof o.activityName === "string" ? o.activityName.slice(0, 120) : null, startedAt, durationS: Math.min(172_800, Math.round(dur)),
    distanceM: meters ? Math.round(meters) : null, avgHr: heart(n(o, "averageHR")), maxHr: heart(n(o, "maxHR")), calories: calories === null ? null : Math.round(calories), elevationM: up === null ? null : Math.round(up), raw: o,
    // Een bestand kan ook een oude VO2 max herhalen, zoals bij fietsen. Alleen als Garmin er bij de activiteit zelf een noemt, telt hij.
    vo2max: vo2 && vo2 >= 10 && vo2 < 100 ? (detail?.vo2 && Math.abs(detail.vo2 - vo2) <= 1.5 ? detail.vo2 : vo2) : null,
    hrZones: zones.some((x) => x > 0) ? { seconds: zones, ...(easy && { easy }), ...(run && detail?.beats && { beats: detail.beats }) } : null, splits: run && detail?.splits?.length ? detail.splits : null, gpsOff: (run && gpsOff(detail)) || null,
  };
}
