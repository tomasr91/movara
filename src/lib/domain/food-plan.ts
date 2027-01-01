import { dayInZone, timeInZone } from "./dates";
import { round } from "./strength";
import type { ActivityRow } from "./types";

export type FoodTip = { key: string; title: string; text: string };
/** Een vaste portie die iemand vaak neemt, met het eiwit daarin. */
export type Portion = { label: string; protein: number };
/** Eén product uit een voorstel, `times` keer genomen. */
export type Pick = { label: string; protein: number; times: number };
/** `share` is het deel van je doel dat binnen is, `part` hoeveel gram nu past. */
export type Need = FoodTip & { left: number; share: number; part: number | null; picks: Pick[]; /** Gram dat naar verwachting nog uit het avondeten komt. */ dinner: number };
type FoodPlan = { need: Need; moment: FoodTip | null };
type Input = {
  today: string; /** Uur van de dag, 0 tot 24. */ hour: number; protein: number; goal: number; entries: number; portions: Portion[]; /** Gram uit het avondeten dat nog komt, zie `dinnerAhead`. */ dinner?: number;
  activities: ActivityRow[];
};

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
/** Tot acht uur 's avonds rekenen we op een gewoon avondeten, zolang het er nog niet staat. */
export const dinnerAhead = (eaten: boolean, hour: number) => (hour < 20 && !eaten ? DINNERS[1].protein : 0);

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

/** Ongeveer 20 tot 40 gram per keer, verspreid over de dag (Voedingscentrum). Het totaal van de dag telt het zwaarst. */
const MEAL = 40;
function need({ protein, goal, hour, entries, portions, dinner: ahead = 0 }: Input): Need {
  const left = Math.max(0, Math.round(goal - protein)), dinner = Math.min(left, ahead), rest = left - dinner, base = { left, dinner, share: goal > 0 ? Math.min(1, protein / goal) : 1, part: null, picks: [] };
  if (left < 5) return { ...base, key: "met", title: "Je eiwit voor vandaag is binnen", text: "Meer hoeft niet. Kies de rest van de dag waar je zin in hebt." };
  const title = `Nog ${left} gram eiwit`;
  const supper = { label: DINNER, protein: ahead, times: 1 };
  if (dinner && rest < 5) return { ...base, part: left, picks: [supper], key: "dinner", title, text: "Met een gewoon avondeten ben je er." };
  if (dinner && rest <= 60) { const picks = choose(portions, rest), c = inWords(picks); return { ...base, part: left, picks: [...picks, supper], key: "left", title, text: `Een gewoon avondeten is ongeveer ${ahead} gram. Daarnaast nog ${rest} gram${c ? `, bijvoorbeeld ${c}` : ""}.` }; }
  if (left <= 60) { const picks = choose(portions, left), c = inWords(picks); return { ...base, part: left, picks, key: "left", title, text: c ? `Dat is bijvoorbeeld ${c}.` : "Dat haal je met één of twee eetmomenten waar flink wat eiwit in zit." }; }
  const times = Math.max(1, (hour < 11 ? 4 : hour < 15 ? 3 : hour < 19 ? 2 : 1) - (dinner ? 1 : 0)), part = Math.min(MEAL, Math.round(rest / times / 5) * 5), picks = choose(portions, part), c = inWords(picks), now = { ...base, part, picks }, like = c ? `, bijvoorbeeld ${c}` : "";
  if (hour >= 19) return { ...now, key: "late", title, text: `Dat hoeft vanavond niet allemaal meer. Neem nog ongeveer ${part} gram${like}, en begin morgen wat eerder.` };
  // Zonder invoer weten we niet of er niets gegeten is.
  if (hour >= 13 && entries && protein < goal * 0.2) return { ...now, key: "behind", title, text: `Het grootste deel ligt nog voor je. Neem bij je volgende maaltijd ongeveer ${part} gram${like}, dan hoeft het vanavond niet allemaal tegelijk.` };
  return { ...now, key: "spread", title, text: `Verdeel het over de dag. Neem nu ongeveer ${part} gram${like}.${dinner ? ` Voor je avondeten is al ${ahead} gram gerekend.` : ""}` };
}

/** Alleen na lang sporten. Na kracht zegt `need` al hoeveel eiwit nog, en algemene weetjes horen hier niet. */
function moment({ activities, today }: Input): FoodTip | null {
  const long = activities.filter((a) => a.date === today && ["run", "ride", "walk", "swim"].includes(a.category)).reduce((n, a) => n + a.durationS, 0) >= 3600;
  return long ? { key: "after_long", title: "Vul aan na je lange training", text: "Neem brood, rijst of pasta met iets eiwitrijks erbij. Drink ook wat extra." } : null;
}

export const foodPlan = (d: Input): FoodPlan => ({ need: need(d), moment: moment(d) });
export const portion = (label: string, per100: number, grams: number): Portion => ({ label, protein: round((per100 * grams) / 100, 1) });
