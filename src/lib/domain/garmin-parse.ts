import type { IncomingActivity } from "@/server/activities";
import { sportSlug } from "./track-file";

/** Garmin documenteert de veldnamen niet. Ontbreekt iets, dan blijft het leeg of valt de regel af. */
export type Obj = Record<string, unknown>;
const n = (o: Obj, ...keys: string[]) => { for (const k of keys) if (typeof o[k] === "number" && Number.isFinite(o[k])) return o[k] as number; return null; };
const heart = (v: number | null) => (v !== null && v >= 25 && v <= 250 ? Math.round(v) : null);

export function toActivity(o: Obj): IncomingActivity | null {
  const id = o.activityId, start = String(o.startTimeGMT ?? ""), dur = n(o, "duration", "elapsedDuration", "movingDuration");
  const startedAt = new Date(/Z$|[+-]\d\d:?\d\d$/.test(start) ? start : `${start.replace(" ", "T")}Z`);
  if (!id || Number.isNaN(startedAt.getTime()) || !dur || dur < 1) return null;
  const type = o.activityType as Obj | string | undefined, key = typeof type === "string" ? type : String(type?.typeKey ?? "");
  const meters = n(o, "distance"), calories = n(o, "calories"), up = n(o, "elevationGain");
  return {
    externalId: String(id), typeSlug: sportSlug(key), title: typeof o.activityName === "string" ? o.activityName.slice(0, 120) : null, startedAt, durationS: Math.min(172_800, Math.round(dur)),
    distanceM: meters ? Math.round(meters) : null, avgHr: heart(n(o, "averageHR")), maxHr: heart(n(o, "maxHR")), calories: calories === null ? null : Math.round(calories), elevationM: up === null ? null : Math.round(up), raw: o,
  };
}
export function toSleep(o: Obj): { date: string; minutes: number } | null {
  const v = (o.values as Obj | undefined) ?? o, date = String(o.calendarDate ?? v.calendarDate ?? ""), sec = n(v, "sleepTimeSeconds", "totalSleepTimeInSeconds", "totalSleepSeconds");
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && sec && sec > 0 && sec < 86_400 ? { date, minutes: Math.round(sec / 60) } : null;
}
