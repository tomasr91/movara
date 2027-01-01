import { addDays } from "./dates";
import { complete, type FoodDay } from "./food-patterns";
import { dayProtein } from "./food-plan";

/** Eén dag eiwit. `full` is false als de dag niet af is ingevuld: dan zegt een laag getal niets. */
export type ProteinDay = { date: string; grams: number; goal: number; full: boolean };
export type ProteinTrend = { days: ProteinDay[]; /** Gemiddeld per dag over de ingevulde dagen van de laatste zeven. Null als er geen is. */ perDay: number | null; /** Op hoeveel van de laatste zeven dagen je je doel haalde. */ met: number };

/** De laatste `n` dagen tot en met gisteren, want vandaag is nog niet af. */
export function proteinTrend(days: FoodDay[], today: string, goal: number, n = 7): ProteinTrend {
  const all = Array.from({ length: n }, (_, i): ProteinDay => { const date = addDays(today, i - n), d = days.find((x) => x.date === date); return d ? { date, grams: Math.round(dayProtein(d.items)), goal: d.goal, full: complete(d) } : { date, grams: 0, goal, full: false }; });
  const week = all.slice(-7), full = week.filter((d) => d.full);
  return { days: all, perDay: full.length ? Math.round(full.reduce((s, d) => s + d.grams, 0) / full.length) : null, met: week.filter((d) => d.grams > 0 && d.grams >= d.goal).length };
}
