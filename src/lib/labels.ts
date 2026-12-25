import { RUN_MARKS } from "./domain/activity-stats";
import { clock, dec, duration, km, paceText } from "./format";
import { pace } from "./domain/activity-stats";
import type { ActivityRow } from "./domain/types";

export const SOURCE_LABEL: Record<string, string> = { manual: "Handmatig", workout: "Movara-training", file: "Bestand", garmin: "Garmin", commit: "COMMIT", apple_health: "Apple Health", health_connect: "Health Connect", api: "Externe app" };

export function recordLabel(kind: string) {
  if (kind === "weight") return "Zwaarste gewicht";
  if (kind === "reps") return "Meeste herhalingen";
  if (kind === "e1rm") return "Geschatte 1RM";
  if (kind === "run_distance") return "Langste loop";
  const m = RUN_MARKS.find((x) => kind === `run_pace_${x.m}`);
  return m ? (m.m === 1000 ? "Snelste kilometer" : `Snelste tempo vanaf ${m.label}`) : kind;
}
export function recordValue(kind: string, v: number) {
  if (kind === "weight" || kind === "e1rm") return `${dec(v, 2)} kg`;
  if (kind === "reps") return `${dec(v, 0)} herh.`;
  return kind === "run_distance" ? km(v) : `${clock(v)} /km`;
}
/** De belangrijkste prestatie van een activiteit, in één regel. */
export function headline(a: ActivityRow): string {
  if (a.category === "strength" && a.setCount) return `${a.setCount} sets, ${dec(a.volumeKg ?? 0, 0)} kg volume`;
  const p = pace(a.durationS, a.distanceM, a.paceUnit);
  if (p !== null && a.paceUnit) return paceText(p, a.paceUnit);
  return a.avgHr ? `gem. ${a.avgHr} bpm` : "";
}
export const nameOf = (a: Pick<ActivityRow, "title" | "typeName">) => a.title || a.typeName;
export const durationText = duration;
export const toDrill = (a: ActivityRow) => ({ id: a.id, date: a.date, name: nameOf(a), typeName: a.typeName, category: a.category, icon: a.icon, durationS: a.durationS, distanceM: a.distanceM });

const MEASURES: Record<string, string> = { waist: "Taille", chest: "Borst", arm: "Arm", thigh: "Bovenbeen" };
export const measurementName = (k: string) => MEASURES[k] ?? k;
