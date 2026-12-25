import { correlate, type Correlation } from "./body";
import { addDays } from "./dates";
import { liftsByExercise, type CoachData } from "./insights";
import { performance } from "./strength";

export type Relation = { id: string; title: string; text: string; c: Correlation | null; n: number };
/** Verbanden tussen herstel en training. Beschrijft samenhang, nooit oorzaak. */
export function relations(d: CoachData): Relation[] {
  const sleep = new Map(d.sleep.map((s) => [s.date, s.minutes])), log = new Map(d.recovery.map((r) => [r.date, r]));
  // Prestatie per training ten opzichte van het eigen gemiddelde van de 8 weken ervoor.
  const rel = new Map<string, number[]>();
  for (const h of liftsByExercise(d.lifts).values()) for (const l of h) {
    const v = performance(l), prev = h.filter((x) => x.date < l.date && x.date >= addDays(l.date, -56)).map(performance).filter((x): x is number => x !== null);
    if (v !== null && prev.length >= 3) (rel.get(l.date) ?? rel.set(l.date, []).get(l.date)!).push(v / (prev.reduce((a, b) => a + b, 0) / prev.length));
  }
  const strength: [number, number][] = [], recovered: [number, number][] = [], load: [number, number][] = [], minutes = new Map<string, number>();
  for (const a of d.activities) minutes.set(a.date, (minutes.get(a.date) ?? 0) + a.durationS / 60);
  for (const [date, xs] of rel) { const s = sleep.get(date); if (s !== undefined) strength.push([s, xs.reduce((a, b) => a + b, 0) / xs.length]); }
  for (const [date, r] of log) {
    const s = sleep.get(date); if (s !== undefined && r.recovery !== null) recovered.push([s, r.recovery]);
    if (r.soreness !== null) load.push([minutes.get(addDays(date, -1)) ?? 0, r.soreness]);
  }
  const tell = (c: Correlation | null, n: number, up: string, down: string, none: string) => (!c ? `Nog te weinig gegevens: ${n} van minstens 12 dagen.` : c.strength === "none" ? none : c.r > 0 ? up : down);
  const mk = (id: string, title: string, pairs: [number, number][], up: string, down: string, none: string): Relation => { const c = correlate(pairs); return { id, title, c, n: pairs.length, text: tell(c, pairs.length, up, down, none) }; };
  return [
    mk("slaap-kracht", "Slaap en kracht", strength, "Na langere nachten presteer je op krachttraining gemiddeld iets beter dan je eigen niveau.", "Na langere nachten presteer je op krachttraining gemiddeld iets minder. Dat kan toeval zijn.", "Er is geen duidelijk verband tussen je slaapduur en je krachtprestaties."),
    mk("slaap-herstel", "Slaap en herstelgevoel", recovered, "Na langere nachten voel je je gemiddeld beter hersteld.", "Na langere nachten voel je je gemiddeld juist minder hersteld.", "Er is geen duidelijk verband tussen je slaapduur en hoe hersteld je je voelt."),
    mk("belasting-spierpijn", "Training en spierpijn", load, "Na dagen met meer training heb je de volgende dag gemiddeld meer spierpijn.", "Na dagen met meer training heb je de volgende dag gemiddeld minder spierpijn.", "Er is geen duidelijk verband tussen hoe lang je traint en spierpijn de dag erna."),
  ];
}
