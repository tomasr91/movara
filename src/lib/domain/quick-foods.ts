import { DISH_FOODS, FOODS } from "@/db/reference/foods";
import { stableId } from "../uuid";
import { round } from "./strength";

/**
 * Een knop op Home: eigen naam, product en vaste portie. `top` staat altijd in beeld, de rest onder Meer. `daily` hoort bij
 * wat je elke dag neemt. `mine` staat op alles wat de gebruiker zelf heeft gekozen; `hidden` komt alleen in oude lijsten voor.
 */
export type QuickFood = { foodId: string; label: string; grams: number; top?: boolean; daily?: boolean; hidden?: boolean; mine?: boolean };
export const MAX_QUICK_FOODS = 250;

const product = (slug: string) => stableId(`product:${slug}`);
/** Beginstand tot de gebruiker zelf kiest. */
const DEFAULT_QUICK_FOODS: QuickFood[] = [
  { foodId: product("griekse-yoghurt-0"), label: "Yoghurt", grams: 150, top: true },
  { foodId: product("magere-kwark"), label: "Kwark", grams: 250, top: true },
  { foodId: product("whey-eiwitpoeder"), label: "Scoop whey", grams: 30, top: true },
  { foodId: product("ei"), label: "Ei", grams: 55, top: true },
];

const DISHES = new Set(DISH_FOODS.map((d) => product(d.slug))), STANDARD = new Map(FOODS.map((f) => [product(f.slug), f]));
/**
 * Er stond kort een voorgevuld menu onder de knoppen, en een bewaarde lijst kan dat nog bevatten. Wat de gebruiker daar niet
 * zelf in heeft gekozen of aangepast, valt weg.
 */
const keeps = (q: QuickFood) => {
  const f = STANDARD.get(q.foodId);
  return !q.hidden && (!f || (q.top ?? true) || !!q.daily || !!q.mine || q.label !== f.name || q.grams !== f.servingG);
};
/** Samengestelde maaltijden zijn niet meer te kiezen, behalve als ze in gebruik zijn. Vastgelegde dagen verwijzen er nog naar. */
export function withoutDishes<T extends { id: string; uses: number }>(foods: T[], saved: QuickFood[] | null): T[] {
  const used = new Set((saved ?? []).filter(keeps).map((q) => q.foodId));
  return foods.filter((f) => !DISHES.has(f.id) || f.uses > 0 || used.has(f.id));
}

const weight = (g: number) => `${String(round(g, 1)).replace(".", ",")} g`;
const PLURAL: Record<string, string> = { ei: "eieren", schep: "scheppen", schaaltje: "schaaltjes", portie: "porties", stuk: "stuks", snee: "sneeën", plak: "plakken", glas: "glazen", eetlepel: "eetlepels" };
/** "2 eieren, 110 g" als de hoeveelheid uit hele porties bestaat, anders alleen het gewicht. */
export function portionText(grams: number, servingG: number | null, label: string | null): string {
  const n = servingG ? grams / servingG : 0;
  if (!label || !Number.isInteger(n) || n < 1 || (n > 1 && !PLURAL[label])) return weight(grams);
  return `${/^\d/.test(label) ? "" : `${n} `}${n === 1 ? label : PLURAL[label]}, ${weight(grams)}`;
}

/** Van kwark neem je soms een halve bak. Die knop vraagt eerst hoeveel, de andere voegen meteen hun vaste portie toe. */
export const servings = (q: QuickFood): { label: string; grams: number }[] => (/kwark/i.test(q.label) ? [{ label: "Halve portie", grams: round(q.grams / 2) }, { label: "Hele portie", grams: q.grams }] : []);

export const proteinOf = (food: { protein: number }, grams: number) => round((food.protein * grams) / 100, 1);

/** De knoppen van de gebruiker. Producten die niet meer bestaan, vallen weg. Oude knoppen zonder `top` stonden altijd in beeld. */
export function quickFoods(saved: QuickFood[] | null, foods: { id: string }[]): QuickFood[] {
  const known = new Set(foods.map((f) => f.id));
  return (saved ?? DEFAULT_QUICK_FOODS).filter((q) => known.has(q.foodId) && keeps(q)).map((q) => ({ ...q, top: q.top ?? true }));
}

type Placed = { item: QuickFood; at: number };
/** Verdeelt de knoppen over bovenaan en Meer. `at` is de plek in de volledige lijst. */
export function layoutQuickFoods(items: QuickFood[]): { top: Placed[]; more: Placed[] } {
  const all = items.map((item, at) => ({ item, at }));
  return { top: all.filter((x) => x.item.top), more: all.filter((x) => !x.item.top) };
}

/** Voegt een knop toe, of vervangt de knop op plek `at`. */
export function putQuickFood(items: QuickFood[], at: number | null, q: QuickFood): QuickFood[] {
  const own = { ...q, mine: true };
  return at === null ? [...items, own] : items.map((x, i) => (i === at ? own : x));
}

/** Wat je elke dag neemt en op deze dag nog niet is vastgelegd. */
export function dailyLeft(items: QuickFood[], eaten: { foodId: string | null }[]): QuickFood[] {
  const had = new Set(eaten.map((e) => e.foodId));
  return items.filter((q) => q.daily && !had.has(q.foodId));
}
