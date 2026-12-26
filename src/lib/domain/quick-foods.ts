import { DISH_FOODS, FOODS } from "@/db/reference/foods";
import { stableId } from "../uuid";
import { round } from "./strength";

/**
 * Een knop op Home: eigen naam, product en vaste portie. `top` staat altijd in beeld, de rest in het uitklapmenu.
 * `daily` hoort bij wat je elke dag neemt. `hidden` onthoudt dat een standaardknop is geschrapt.
 */
export type QuickFood = { foodId: string; label: string; grams: number; top?: boolean; daily?: boolean; hidden?: boolean };
export const MAX_QUICK_FOODS = 250;

const product = (slug: string) => stableId(`product:${slug}`);
/** Bovenaan tot de gebruiker zelf kiest. */
const TOP: QuickFood[] = [
  { foodId: product("griekse-yoghurt-0"), label: "Yoghurt", grams: 150, top: true },
  { foodId: product("magere-kwark"), label: "Kwark", grams: 250, top: true },
  { foodId: product("whey-eiwitpoeder"), label: "Scoop whey", grams: 30, top: true },
  { foodId: product("ei"), label: "Ei", grams: 55, top: true },
];

/** Losse ingrediënten waar veel eiwit in zit. Al het andere is te vinden via zoeken. */
const MENU: [group: string, slugs: string][] = [
  ["Zuivel en ei", "griekse-yoghurt-0 magere-kwark skyr-naturel huttenkase eiwityoghurt eiwitpudding ei kaas-30 mozzarella"],
  ["Poeder en repen", "whey-eiwitpoeder caseinepoeder vegan-eiwitpoeder eiwitdrank eiwitreep"],
  ["Vlees", "kipfilet-gebakken kipdijfilet kalkoenfilet rundergehakt-mager biefstuk varkenshaas kipfilet-vleeswaren beef-jerky"],
  ["Vis", "zalm tonijn-in-water kabeljauw makreel-gerookt garnalen"],
  ["Plantaardig", "tofu tempe seitan vegetarische-stukjes edamame linzen-gekookt kikkererwten kidneybonen"],
  ["Noten en zaden", "ongezouten-gemengde-noten amandelen pinda-s-ongezouten pindakaas pompoenpitten"],
];
/** Stonden op 26 december 2026 kort in het menu. Een bewaarde lijst kan ze nog bevatten. */
const RETIRED = `griekse-yoghurt halfvolle-kwark skyr-met-smaak cottage-cheese magere-yoghurt sojayoghurt-ongezoet halfvolle-melk karnemelk eiwitshake-met-melk chocolade-eiwitmelk
  kipreepjes-gebakken kipschnitzel kipsate-zonder-saus kipshoarma pulled-chicken hamburger-rund gehaktbal zalm-gerookt tilapia forel-gerookt sardines-in-blik haring mosselen-gekookt
  omelet kaas-48 feta halloumi geitenkaas-zacht parmezaan achterham rosbief rookvlees eiwitbrood eiwitwrap vegaburger falafel zwarte-bonen linzenpasta-gekookt hummus
  cashewnoten walnoten pistachenoten edamame-geroosterd hennepzaad biltong`.split(/\s+/);
const OWN = "Eigen producten", SEED = new Map(FOODS.map((f) => [f.slug, f]));
const PLACE = new Map<string, { group: string; at: number }>();
/** Het hele menu met de standaardportie van elk product. */
const DEFAULTS: QuickFood[] = MENU.flatMap(([group, slugs]) => slugs.split(" ").map((slug) => {
  const f = SEED.get(slug);
  if (!f) throw new Error(`Onbekend product ${slug} in het menu`);
  PLACE.set(product(slug), { group, at: PLACE.size });
  return { foodId: product(slug), label: f.name, grams: f.servingG, top: false };
}));
const DISHES = new Set(DISH_FOODS.map((d) => product(d.slug)));
const GONE = new Map([...DISH_FOODS.map((d) => d.slug), ...RETIRED].map((slug) => [product(slug), SEED.get(slug)!]));
/** Een knop die uit het standaardmenu is gehaald, blijft alleen als de gebruiker er zelf iets aan heeft ingesteld. */
const keeps = (q: QuickFood) => {
  const f = GONE.get(q.foodId);
  return !f || (!q.hidden && ((q.top ?? true) || !!q.daily || q.label !== f.name || q.grams !== f.servingG));
};
/** Samengestelde maaltijden zijn niet meer te kiezen, behalve als ze in gebruik zijn. Vastgelegde dagen verwijzen er nog naar. */
export function withoutDishes<T extends { id: string; uses: number }>(foods: T[], saved: QuickFood[] | null): T[] {
  const used = new Set((saved ?? []).filter(keeps).map((q) => q.foodId));
  return foods.filter((f) => !DISHES.has(f.id) || f.uses > 0 || used.has(f.id));
}
const PARTS = new Map(DISH_FOODS.map((d) => [product(d.slug), d.parts]));

const weight = (g: number) => `${String(round(g, 1)).replace(".", ",")} g`;
const PLURAL: Record<string, string> = { ei: "eieren", schep: "scheppen", schaaltje: "schaaltjes", portie: "porties", stuk: "stuks", snee: "sneeën", plak: "plakken", glas: "glazen", eetlepel: "eetlepels" };
/** "2 eieren, 110 g" als de hoeveelheid uit hele porties bestaat, anders alleen het gewicht. */
export function portionText(grams: number, servingG: number | null, label: string | null): string {
  const n = servingG ? grams / servingG : 0;
  if (!label || !Number.isInteger(n) || n < 1 || (n > 1 && !PLURAL[label])) return weight(grams);
  return `${/^\d/.test(label) ? "" : `${n} `}${n === 1 ? label : PLURAL[label]}, ${weight(grams)}`;
}

export const proteinOf = (food: { protein: number }, grams: number) => round((food.protein * grams) / 100, 1);

/** Waar een samengestelde maaltijd uit bestaat, of null bij een los product. */
export function dishParts(foodId: string): string | null {
  return PARTS.get(foodId)?.map((p) => `${p.name.toLowerCase()} ${weight(p.grams)}`).join(", ") ?? null;
}

/**
 * Alle knoppen: wat de gebruiker heeft bewaard, aangevuld met het standaardmenu. Producten die niet meer bestaan, vallen weg.
 * Knoppen van voor het uitklapmenu hebben geen `top` en stonden altijd in beeld.
 */
export function quickFoods(saved: QuickFood[] | null, foods: { id: string }[]): QuickFood[] {
  const known = new Set(foods.map((f) => f.id)), mine = (saved ?? TOP).filter(keeps).map((q) => ({ ...q, top: q.top ?? true })), has = new Set(mine.map((q) => q.foodId));
  return [...mine, ...DEFAULTS.filter((q) => !has.has(q.foodId))].filter((q) => known.has(q.foodId));
}

export type Placed = { item: QuickFood; at: number };
/** Verdeelt de knoppen over bovenaan en de groepen van het menu. `at` is de plek in de volledige lijst. */
export function layoutQuickFoods(items: QuickFood[]): { top: Placed[]; groups: { name: string; items: Placed[] }[] } {
  const shown = items.map((item, at) => ({ item, at })).filter((x) => !x.item.hidden), rest = shown.filter((x) => !x.item.top);
  const order = (x: Placed) => PLACE.get(x.item.foodId)?.at ?? Infinity;
  const groups = [OWN, ...MENU.map(([name]) => name)].map((name) => ({ name, items: rest.filter((x) => (PLACE.get(x.item.foodId)?.group ?? OWN) === name).sort((a, b) => (order(a) === order(b) ? a.at - b.at : order(a) - order(b))) }));
  return { top: shown.filter((x) => x.item.top), groups: groups.filter((g) => g.items.length) };
}

/** Voegt een knop toe of vervangt hem. Een eerder geschrapte knop voor hetzelfde product komt zo terug. */
export function putQuickFood(items: QuickFood[], at: number | null, q: QuickFood): QuickFood[] {
  if (at !== null) return items.map((x, i) => (i === at ? q : x)).filter((x, i) => i === at || !(x.hidden && x.foodId === q.foodId));
  // Hetzelfde product staat al in het menu: die knop wordt bijgewerkt in plaats van een tweede te maken.
  const same = items.findIndex((x) => x.foodId === q.foodId && (x.hidden || !x.top));
  return same < 0 ? [...items, q] : items.map((x, i) => (i === same ? q : x));
}
/** Schrapt een knop. Standaardknoppen blijven verborgen bewaard, anders komen ze vanzelf terug. */
export function dropQuickFood(items: QuickFood[], at: number): QuickFood[] {
  const id = items[at].foodId, standard = PLACE.has(id) && !items.some((x, i) => i !== at && x.foodId === id);
  return standard ? items.map((x, i) => (i === at ? { ...x, top: false, daily: false, hidden: true } : x)) : items.filter((_, i) => i !== at);
}

/** Wat je elke dag neemt en op deze dag nog niet is vastgelegd. */
export function dailyLeft(items: QuickFood[], eaten: { foodId: string | null }[]): QuickFood[] {
  const had = new Set(eaten.map((e) => e.foodId));
  return items.filter((q) => q.daily && !q.hidden && !had.has(q.foodId));
}
