import { dayInZone, timeInZone } from "./dates";
import { round } from "./strength";

/** Een vaste portie die iemand vaak neemt, met het eiwit daarin. */
export type Portion = { label: string; protein: number };
type Pick = Portion & { times: number };

/** De knop op Home. Een maaltijd kan ook je lunch zijn. */
export const MEAL_NAME = "Maaltijd";
/** Zo heette de knop eerst. Eerder ingevulde dagen houden die naam. */
export const DINNER = "Avondeten";
export const isMeal = (name: string) => name === MEAL_NAME || name === DINNER;
type Eaten = { name: string; createdAt: Date };
/** Vanaf drie uur 's middags is een maaltijd je avondeten, net als een die je op een latere dag invult. */
const DINNER_FROM = "15:00";
/** Staat het avondeten er al? Een lunch alleen telt daar niet voor, een tweede maaltijd wel. */
export function hasDinner(items: Eaten[], date: string, tz: string): boolean {
  const meals = items.filter((i) => i.name === MEAL_NAME);
  return items.some((i) => i.name === DINNER) || meals.length > 1 || meals.some((m) => dayInZone(m.createdAt, tz) > date || timeInZone(m.createdAt, tz) >= DINNER_FROM);
}
/** Schattingen voor een Nederlandse warme maaltijd. Het stukje vlees of vis maakt het verschil. */
export const DINNERS = [
  { label: "Weinig", protein: 15, example: "Pasta met tomatensaus, of soep met brood" },
  { label: "Gewoon", protein: 30, example: "Aardappels, groente en een stukje vlees" },
  { label: "Veel", protein: 45, example: "Een flink stuk kip, vis of biefstuk" },
];
/** Gram eiwit uit een koekje, stukje chocola of melk in de koffie, zodat je dat niet hoeft bij te houden. Een schatting. */
export const SNACKS = 5;
/** Het eiwit van een dag, met de kleine dingen erbij. Vulde je niets in, dan blijft het nul en telt de dag niet als ingevuld. */
export const dayProtein = (items: { protein: number }[]) => (items.length ? items.reduce((n, x) => n + x.protein, SNACKS) : 0);

const and = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} en ${n.at(-1)}` : n[0]);
const NAMES: [RegExp, string, string][] = [[/kwark/i, "een bak kwark", "twee bakken kwark"], [/yoghurt/i, "een bak yoghurt", "twee bakken yoghurt"], [/skyr/i, "een bak skyr", "twee bakken skyr"], [/scoop|whey|shake/i, "een scoop whey", "twee scoops whey"], [/^(gekookt )?ei(eren)?$/i, "een ei", "twee eieren"]];
const named = (label: string, n: 1 | 2) => { const k = NAMES.find(([r]) => r.test(label)); return k ? k[n] : n === 1 ? label.toLowerCase() : `twee keer ${label.toLowerCase()}`; };

/** Hooguit drie porties die samen het dichtst bij `grams` komen. Liever weinig producten, en liever iets te veel dan te weinig. */
function choose(portions: Portion[], grams: number): Pick[] {
  const p = portions.filter((x) => x.protein >= 5).slice(0, 8);
  let best: { cost: number; pick: number[] } | null = null;
  const walk = (from: number, pick: number[], sum: number) => {
    if (pick.length) { const gap = sum - grams, cost = (gap < 0 ? -gap * 1.5 : gap) + pick.length * 2 + (pick.length - new Set(pick).size) * 2; if (!best || cost < best.cost) best = { cost, pick }; }
    if (pick.length < 3) for (let i = from; i < p.length; i++) if (pick.filter((x) => x === i).length < 2) walk(i, [...pick, i], sum + p[i].protein);
  };
  walk(0, [], 0);
  const pick = (best as { pick: number[] } | null)?.pick ?? [];
  return [...new Set(pick)].map((i) => ({ ...p[i], times: pick.filter((x) => x === i).length }));
}
const inWords = (picks: Pick[]) => (picks.length ? and(picks.map((x) => named(x.label, x.times > 1 ? 2 : 1))) : null);
export const combine = (portions: Portion[], grams: number) => inWords(choose(portions, grams));

export const portion = (label: string, per100: number, grams: number): Portion => ({ label, protein: round((per100 * grams) / 100, 1) });
