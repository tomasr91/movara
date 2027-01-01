import { addDays, isoWeekday } from "./dates";
import { combine, dayProtein, type Portion } from "./food-plan";

export type FoodItem = { name: string; foodId: string | null; protein: number };
export type FoodDay = { date: string; goal: number; items: FoodItem[]; /** Het avondeten staat erbij, zie `hasDinner`. */ dinner: boolean };
/** Twee balken tegenover je doel, met wat je kunt doen. `why` legt uit waar de cijfers vandaan komen. */
export type FoodPattern = { key: "falling" | "weekend" | "free" | "product" | "fixed"; title: string; step: string; why: string; goal: number; bars: { label: string; grams: number }[] };
type Input = { today: string; days: FoodDay[]; /** Dagen waarop je sportte. */ sport: Set<string>; portions: (Portion & { foodId: string })[] };
type Row = { date: string; grams: number; goal: number; foods: Set<string> };

/** Onder 85% van je doel is te weinig, en pas vanaf 15 procentpunt verschil is iets een patroon en geen toeval. */
const LOW = 0.85, GAP = 0.15, MIN = 3;
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length, share = (r: Row[]) => mean(r.map((x) => x.grams / x.goal)), grams = (r: Row[]) => Math.round(mean(r.map((x) => x.grams)));

/**
 * Alleen dagen die af zijn. Zonder avondeten weten we niet of iemand weinig at of weinig invulde, dus zo'n dag telt pas mee als
 * het doel toch al gehaald is.
 */
export const complete = (d: FoodDay) => d.goal > 0 && ((d.items.length >= 2 && d.dinner) || dayProtein(d.items) >= d.goal);

/** Wat opvalt in je eten en waar je iets aan kunt doen, hooguit twee. Is er niets, dan blijft de lijst leeg. */
export function foodPatterns({ today, days, sport, portions }: Input): FoodPattern[] {
  const all: Row[] = days.filter((d) => d.date < today && complete(d)).map((d) => ({ date: d.date, goal: d.goal, grams: dayProtein(d.items), foods: new Set(d.items.flatMap((i) => i.foodId ?? [])) }));
  const rows = all.filter((r) => r.date >= addDays(today, -28)), out: FoodPattern[] = [];
  const goal = Math.round(mean(rows.length ? rows.map((r) => r.goal) : [0])), short = (r: Row[]) => Math.max(5, Math.round(mean(r.map((x) => x.goal - x.grams)))), extra = (r: Row[]) => combine(portions, short(r)) ?? `ongeveer ${short(r)} gram eiwit`;
  const why = (a: Row[], b: Row[]) => `Gemiddeld over ${a.length} en ${b.length} dagen. Dagen waarop je avondeten niet is ingevuld, tellen niet mee.`;
  const differs = (low: Row[], high: Row[], min = MIN) => low.length >= min && high.length >= min && share(low) < LOW && share(high) - share(low) >= GAP;
  const split = (test: (r: Row) => boolean) => [rows.filter(test), rows.filter((r) => !test(r))];

  // Gezakt: twee weken tegenover de vier daarvoor, met het product dat je het meest bent gaan overslaan.
  const now = all.filter((r) => r.date >= addDays(today, -14)), before = all.filter((r) => r.date < addDays(today, -14) && r.date >= addDays(today, -42));
  if (differs(now, before, 5)) {
    const often = (r: Row[], id: string) => (r.filter((x) => x.foods.has(id)).length / r.length) * 7, gone = portions.map((p) => ({ label: p.label.toLowerCase(), was: Math.round(often(before, p.foodId)), is: Math.round(often(now, p.foodId)), lost: (often(before, p.foodId) - often(now, p.foodId)) * p.protein })).filter((x) => x.was - x.is >= 2).sort((a, b) => b.lost - a.lost)[0];
    out.push({ key: "falling", title: gone ? `Neem weer vaker ${gone.label}` : "Je eiwit zakt", step: gone ? `Eerst ${gone.was} keer per week, nu ${gone.is || "niet meer"}${gone.is ? " keer" : ""}.` : `Neem elke dag ${extra(now)} extra.`, why: why(before, now), goal, bars: [{ label: "Eerder", grams: grams(before) }, { label: "Laatste 2 weken", grams: grams(now) }] });
  }
  const [weekend, work] = split((r) => isoWeekday(r.date) > 5), [active, free] = split((r) => sport.has(r.date));
  if (differs(weekend, work)) out.push({ key: "weekend", title: "Eet in het weekend meer eiwit", step: `Neem op zaterdag en zondag ${extra(weekend)} extra.`, why: why(work, weekend), goal, bars: [{ label: "Doordeweeks", grams: grams(work) }, { label: "Weekend", grams: grams(weekend) }] });
  if (differs(free, active)) out.push({ key: "free", title: "Eet op rustdagen net zo veel eiwit", step: `Neem op een dag zonder sport ${extra(free)} extra.`, why: `${why(active, free)} Je spieren herstellen juist op rustdagen.`, goal, bars: [{ label: "Sportdagen", grams: grams(active) }, { label: "Rustdagen", grams: grams(free) }] });
  // Eén product dat het verschil maakt tussen wel en niet halen.
  if (!out.length) {
    const best = portions.map((p) => { const [yes, no] = split((r) => r.foods.has(p.foodId)); return { p, yes, no }; }).filter(({ yes, no }) => differs(no, yes) && share(yes) >= 0.95).sort((a, b) => share(b.yes) - share(b.no) - share(a.yes) + share(a.no))[0];
    if (best) { const n = best.p.label.toLowerCase(); out.push({ key: "product", title: `Neem elke dag ${n}`, step: `Met ${n} haal je meestal je doel, zonder niet.`, why: why(best.yes, best.no), goal, bars: [{ label: `Met ${n}`, grams: grams(best.yes) }, { label: "Zonder", grams: grams(best.no) }] }); }
    else if (rows.length >= 7 && share(rows) < LOW) out.push({ key: "fixed", title: "Je komt elke dag wat tekort", step: `Neem elke dag ${extra(rows)} extra, op een vast moment.`, why: `Gemiddeld over ${rows.length} dagen. Dagen waarop je avondeten niet is ingevuld, tellen niet mee.`, goal, bars: [{ label: "Gemiddeld per dag", grams: grams(rows) }] });
  }
  return out.slice(0, 2);
}
