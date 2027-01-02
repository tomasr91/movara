import type { Race } from "./aims";
import { addDays, addMonths, monthStart } from "./dates";
import { trusted } from "./fitness";
import type { ActivityRow } from "./types";

/**
 * Hoe ver je bent met een afstand in een tempo, zoals 10 km op 9 km/u. Dat zijn twee dingen: de afstand aankunnen, en daar snel genoeg
 * voor zijn. Je tempo op die afstand volgt uit je snelste loop, met de formule van Riegel (1981): tijd × (afstand / gelopen)^1,06.
 */
const WINDOW = 42, RIEGEL = 1.06;
/** Een kortere loop zegt te weinig over een lange afstand. */
const MIN_KM = 3;
/** Horloges meten een tiende meer of minder. */
const FULL = 0.99;
/** Sneller dan 18 km/u gemiddeld is geen loop, maar een fietsrit die het horloge verkeerd bewaarde. */
const TOO_FAST = 200;

export type RaceRun = { id: string; date: string; km: number; /** Gemiddeld, in seconden per kilometer. */ pace: number };
export type RaceView = {
  aim: Race;
  /** Je verste loop van de laatste zes weken. */ longest: RaceRun | null;
  /** Hoe snel je de afstand nu naar schatting loopt, uit je snelste loop van de laatste zes weken. `rough` als die korter was dan de helft. */
  speed: { pace: number; from: RaceRun; rough: boolean } | null;
  /** Zo ver houd je je doeltempo nu naar schatting vol, op een halve kilometer. Loopt pas vol als je doel binnen bereik is. */ hold: number | null;
  /** De dag waarop je het haalde. */ reached: string | null;
};

export const kmh = (pace: number) => 3600 / pace;
/** Het tempo dat bij deze loop hoort op een langere afstand. Was de loop zelf lang genoeg, dan telt hij zoals hij was. */
export const paceAt = (run: Pick<RaceRun, "km" | "pace">, km: number) => (run.km >= km * FULL ? run.pace : run.pace * (km / run.km) ** (RIEGEL - 1));

/** Dezelfde formule andersom: tot welke afstand je een tempo volhoudt. */
export const holdsFor = (run: Pick<RaceRun, "km" | "pace">, pace: number) => run.km * (pace / run.pace) ** (1 / (RIEGEL - 1));

/** Op een halve kilometer, en nooit verder dan het doel. */
const holdKm = (run: RaceRun, aim: Race) => Math.min(aim.km, Math.floor(holdsFor(run, aim.pace) * 2) / 2);

export const raceRuns = (rows: ActivityRow[], today: string): RaceRun[] =>
  trusted(rows).filter((a) => a.category === "run" && a.date <= today && !!a.distanceM && a.durationS > 0).sort((a, b) => a.startedAt.localeCompare(b.startedAt)).map((a) => ({ id: a.id, date: a.date, km: a.distanceM! / 1000, pace: a.durationS / (a.distanceM! / 1000) })).filter((r) => r.pace >= TOO_FAST);

export function raceView(rows: ActivityRow[], today: string, aim: Race): RaceView {
  const all = raceRuns(rows, today), near = all.filter((r) => r.date > addDays(today, -WINDOW));
  const best = near.filter((r) => r.km >= MIN_KM).sort((a, b) => paceAt(a, aim.km) - paceAt(b, aim.km))[0];
  return {
    aim, longest: near.reduce<RaceRun | null>((m, r) => (!m || r.km > m.km ? r : m), null),
    speed: best ? { pace: paceAt(best, aim.km), from: best, rough: best.km < aim.km / 2 } : null,
    hold: best ? holdKm(best, aim) : null,
    reached: all.find((r) => r.km >= aim.km * FULL && Math.round(r.pace) <= Math.round(aim.pace))?.date ?? null,
  };
}

export type RaceHistory = {
  /** Per loop: je verwachte snelheid op dat moment (`value`, zoals op de kaart) en wat die ene loop aangaf (`raw`), in km per uur. */ speed: { date: string; value: number; raw: number }[];
  /** Per maand je verste loop en hoe ver je het doeltempo volhield. Een maand zonder loops staat op nul. */ months: { month: string; longest: number; hold: number }[];
};
/** Hoe je loopdoel dichterbij kwam, over deze maand en de twaalf ervoor. Begint bij je eerste loop in die tijd. */
export function raceHistory(rows: ActivityRow[], today: string, aim: Race): RaceHistory {
  const start = addMonths(monthStart(today), -12), runs = raceRuns(rows, today).filter((r) => r.date >= start);
  if (!runs.length) return { speed: [], months: [] };
  const days = [...new Set(runs.filter((r) => r.km >= MIN_KM).map((r) => r.date))], speed = days.map((date) => ({ date, value: kmh(raceView(rows, date, aim).speed!.pace), raw: Math.max(...runs.filter((r) => r.date === date && r.km >= MIN_KM).map((r) => kmh(paceAt(r, aim.km)))) }));
  const months: RaceHistory["months"] = [];
  for (let month = monthStart(runs[0].date); month <= today; month = addMonths(month, 1)) {
    const own = runs.filter((r) => monthStart(r.date) === month), holds = own.filter((r) => r.km >= MIN_KM).map((r) => holdKm(r, aim));
    months.push({ month, longest: Math.max(0, ...own.map((r) => r.km)), hold: Math.max(0, ...holds) });
  }
  return { speed, months };
}
