import { addDays } from "./dates";
import type { ActivityRow } from "./types";

/** Zo vaak per week wil je kracht en cardio doen. */
export type WeekGoal = { strength: number; cardio: number };
/** Een dag met minder cardio dan dit telt niet: kort infietsen voor een krachttraining is een warming-up. */
export const CARDIO_MIN_S = 15 * 60;

/** Dagen met kracht en dagen met cardio, van `from` tot en met `to`. Een dag met allebei telt voor allebei. */
export function weekCounts(rows: ActivityRow[], from: string, to: string): WeekGoal {
  const strength = new Set<string>(), cardio = new Map<string, number>();
  for (const r of rows) {
    if (r.date < from || r.date > to || r.loose) continue;
    if (r.category === "strength") strength.add(r.date); else cardio.set(r.date, (cardio.get(r.date) ?? 0) + r.durationS);
  }
  return { strength: strength.size, cardio: [...cardio.values()].filter((s) => s >= CARDIO_MIN_S).length };
}
/** De stand over de laatste 7 dagen, vandaag meegerekend. Zo begint maandag niet weer op nul. */
export const lastWeek = (rows: ActivityRow[], today: string) => weekCounts(rows, addDays(today, -6), today);
export type GymWeek = { from: string; to: string; times: number };
/** Hoe vaak je naar de gym ging, per zeven dagen, van oud naar nieuw. De laatste loopt tot en met vandaag, net als bij `cardioWeeks`. */
export const gymWeeks = (rows: ActivityRow[], today: string, weeks = 8): GymWeek[] => Array.from({ length: weeks }, (_, i) => { const to = addDays(today, -7 * (weeks - 1 - i)), from = addDays(to, -6); return { from, to, times: weekCounts(rows, from, to).strength }; });
/** Gemiddeld per week over de laatste vier weken. */
export const perWeek = (rows: ActivityRow[], today: string): WeekGoal => { const n = weekCounts(rows, addDays(today, -27), today); return { strength: n.strength / 4, cardio: n.cardio / 4 }; };
/** Alles voor het beeld "Ga je vaak genoeg?". Losse sets zijn geen keer gym. */
export const gymVisits = (rows: ActivityRow[], goal: number, today: string) => ({ weeks: gymWeeks(rows, today), perWeek: perWeek(rows, today).strength, goal, last: rows.filter((r) => r.category === "strength" && !r.loose && r.date <= today).map((r) => r.date).sort().at(-1) ?? null, today });
