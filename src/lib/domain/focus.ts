import { strengthRows } from "./arm-strength";
import { growing } from "./aims";
import type { CoachData } from "./insights";
import { muscleAttention } from "./muscle-attention";
import { dec } from "@/lib/format";
import { perWeek } from "./week-goal";
import { MUSCLE_LABEL, type MuscleId } from "./types";

/* De vaste vragen aan de coach. */

export const ASK = [{ id: "genoeg", q: "Train ik genoeg?" }, { id: "sterker", q: "Word ik sterker?" }] as const;
export type AskId = (typeof ASK)[number]["id"];
export type Reply = { verdict: string; text: string };
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`), low = (m: MuscleId) => MUSCLE_LABEL[m].toLowerCase(), up = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Eén woord en één zin. Het beeld eronder doet de rest. Null als er te weinig gegevens zijn: dan staat de vraag er niet. */
export function reply(id: AskId, d: CoachData): Reply | null {
  if (id === "genoeg") {
    const { counted, muscles } = muscleAttention(d.activities, d.lifts, d.today, d.aims.focus).strength, all = muscles.filter((m) => m.value || growing(d.aims.focus).includes(m.id)), fine = all.filter((m) => m.level >= 1), less = all.filter((m) => m.level < 1).sort((a, b) => a.level - b.level);
    if (counted < 2) return null;
    // Zonder nadruk volgt het aantal sets per spier vanzelf uit hoe vaak je gaat, dus dan is dat de vraag.
    if (!d.aims.focus.length) { const n = perWeek(d.activities, d.today).strength, goal = d.aims.strength; return { verdict: n >= goal ? "Ja" : n >= goal * 0.6 ? "Bijna" : "Nog niet", text: `Je ging de laatste 4 weken gemiddeld ${dec(n)} keer per week naar de gym. Je doel is ${goal}.` }; }
    const mean = all.reduce((n, m) => n + m.level, 0) / all.length;
    return { verdict: !less.length ? "Ja" : mean >= 0.6 ? "Bijna" : "Nog niet", text: !less.length ? "Gemiddeld over 4 weken krijgen alle spieren die je traint genoeg sets." : `${fine.length ? `${up(and(fine.slice(0, 3).map((m) => low(m.id))))} wel. ` : ""}Over 4 weken het minst: ${and(less.slice(0, 2).map((m) => low(m.id)))}.` };
  }
  // Je armen en schouders tellen mee zodra er een verschil te zien is.
  const { arms, machines } = strengthRows(d), mine = arms.flatMap((a) => a.trend ?? []), t = [...mine, ...machines].filter((x) => x.change !== null), fresh = mine.length > 0 && mine.every((x) => x.change === null), more = t.filter((x) => x.change! >= 0.03).length, less = t.filter((x) => x.change! <= -0.03).length;
  if (!t.length) return null;
  return { verdict: more >= t.length / 2 && more > less ? "Ja" : more > less ? "Een beetje" : less > more ? "Nu niet" : "Je blijft gelijk", text: `${more} van ${t.length} ${mine.some((x) => x.change !== null) ? "oefeningen sterker dan eerst" : "apparaten sterker dan drie maanden geleden"}${less ? `, ${less} minder` : ""}.${fresh ? " Je armen en schouders volg je pas net." : ""}` };
}
