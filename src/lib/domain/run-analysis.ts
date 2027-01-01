import { addDays } from "./dates";
import { cardioWeeks, pacing, trusted, VO2_RUNS } from "./fitness";
import type { ActivityRow } from "./types";

/**
 * Wat je van één loop leert: je rustige tempo, of je het volhield, hoe hij zich verhoudt tot eerdere loops en hoe ver je van je
 * doel bent. Alles komt uit tempo en hartslag. Ontbreekt daar iets, dan is dat onderdeel null en staat het niet in het verslag.
 */
export type RunAnalysis = { easy: EasyPace | null; held: Held | null; fitter: Fitter | null; goal: GoalView };
type RunKm = { km: number; pace: number; hr: number; easy: boolean };
/** `pace` is het gemiddelde van de kilometers onder `under`. Null als dat er te weinig zijn. */
export type EasyPace = { pace: number | null; under: number; kms: RunKm[] };
/** Meters per hartslag in de eerste en de tweede helft. `change` -0,05 is 5% minder ver per hartslag. */
export type Held = { first: number; second: number; change: number; level: "yes" | "almost" | "no" };
/** Je tempo omgerekend naar dezelfde hartslag. De laatste is deze loop. */
export type Fitter = { hr: number; runs: { date: string; pace: number }[]; enough: boolean; /** Tegenover het midden van je eerdere loops, 0,03 is 3% sneller. */ change: number; level: "up" | "same" | "down" };
export type GoalView = { vo2: number | null; minutes: number; target: number; /** Nog te weinig loops om op de VO2 max te bouwen. */ rough: boolean };

const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
const median = (n: number[]) => { const s = [...n].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const full = (a: ActivityRow) => (a.splits ?? []).filter((s) => s.km >= 0.99 && s.hr).map((s, i) => ({ km: i + 1, pace: s.seconds / s.km, hr: s.hr! }));

/** Onder welke hartslag het rustig is: je eigen grens, anders die van je zones. */
const easyUnder = (a: ActivityRow, own?: number | null) => own ?? (a.hrZones?.easy ? a.hrZones.easy + 1 : null);

/** Je rustige tempo in deze loop, op vijf seconden. Eén kilometer kan toeval zijn, dus pas vanaf twee. */
export function easyPace(raw: ActivityRow, own?: number | null): EasyPace | null {
  const [a] = trusted([raw]), under = easyUnder(a, own), kms = full(a);
  if (!under || kms.length < 2) return null;
  const list = kms.map((k) => ({ ...k, easy: k.hr < under })), slow = list.filter((k) => k.easy);
  return { under, kms: list, pace: slow.length >= 2 ? Math.round(mean(slow.map((k) => k.pace)) / 5) * 5 : null };
}
const PACE_DAYS = 90;
/** Het rustige tempo uit je laatste loop waarin dat te zien was. */
export function lastEasyPace(rows: ActivityRow[], today: string, own?: number | null): number | null {
  for (const a of rows.filter((r) => r.category === "run" && r.date <= today && r.date > addDays(today, -PACE_DAYS)).sort((x, y) => y.startedAt.localeCompare(x.startedAt))) { const p = easyPace(a, own)?.pace; if (p) return p; }
  return null;
}

/** Tot 5% minder ver per hartslag hoort bij een loop die je goed volhoudt. */
const HELD = 0.05, FADED = 0.1;
/** Hoe ver je per hartslag kwam, eerste tegenover tweede helft. Alleen bij een gelijkmatige loop: in blokken zegt dit niets. */
export function heldUp(raw: ActivityRow): Held | null {
  const [a] = trusted([raw]), kms = full(a), half = kms.length >> 1, paces = kms.map((k) => k.pace);
  if (kms.length < 4 || Math.max(...paces) > Math.min(...paces) * 1.2) return null;
  const per = (x: typeof kms) => (x.length * 1000) / x.reduce((n, k) => n + (k.pace * k.hr) / 60, 0), first = per(kms.slice(0, half)), second = per(kms.slice(-half)), change = second / first - 1;
  return { first, second, change, level: change >= -HELD ? "yes" : change >= -FADED ? "almost" : "no" };
}

/** Loops met een heel andere hartslag zijn niet eerlijk om te rekenen, zoals blokken. */
const NEAR_HR = 10, STEP = 0.03, SHOWN = 6;
/** Hoe snel je zou lopen bij dezelfde hartslag, naast je eerdere loops van het laatste jaar. Een conclusie komt pas vanaf vier loops. */
export function fitterThan(raw: ActivityRow, rows: ActivityRow[], own?: number | null): Fitter | null {
  const usable = (a: ActivityRow) => a.category === "run" && !!a.distanceM && !!a.avgHr && a.durationS >= 1200, [a] = trusted([raw]);
  if (!usable(a)) return null;
  const old = trusted(rows).filter((x) => usable(x) && x.startedAt < a.startedAt && x.date > addDays(a.date, -365) && Math.abs(x.avgHr! - a.avgHr!) <= NEAR_HR).sort((x, y) => x.startedAt.localeCompare(y.startedAt)).slice(1 - SHOWN);
  if (!old.length) return null;
  const hr = easyUnder(a, own) ?? a.avgHr!, at = (x: ActivityRow) => ((x.durationS / (x.distanceM! / 1000)) * x.avgHr!) / hr, runs = [...old, a].map((x) => ({ date: x.date, pace: at(x) })), change = median(old.map(at)) / at(a) - 1;
  return { hr, runs, enough: runs.length >= VO2_RUNS, change, level: change >= STEP ? "up" : change <= -STEP ? "down" : "same" };
}

/** `count` is het aantal loops waaruit een VO2 max kwam. */
export function runAnalysis(a: ActivityRow, rows: ActivityRow[], count: number, minutes: number, own?: number | null): RunAnalysis {
  return { easy: easyPace(a, own), held: heldUp(a), fitter: fitterThan(a, rows, own), goal: { vo2: a.vo2max ?? null, minutes: cardioWeeks(rows, a.date, 1)[0].minutes, target: minutes, rough: count < VO2_RUNS } };
}

/** Hoe lang je volgende rustige loop is: vijf minuten langer als je het volhield, altijd tussen 30 en `most` minuten. */
export function nextMinutes(last: ActivityRow | undefined, most = 45): { minutes: number; longer: boolean } {
  const base = last ? Math.min(most, Math.max(30, Math.round(last.durationS / 300) * 5)) : 30, longer = !!last && base < most && last.durationS >= 1650 && heldUp(last)?.level === "yes" && !pacing(last);
  return { minutes: longer ? base + 5 : base, longer };
}
