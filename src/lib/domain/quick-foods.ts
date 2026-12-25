import { stableId } from "../uuid";
import { round } from "./strength";

/** Een snelknop op Home: eigen naam, product en vaste portie. */
export type QuickFood = { foodId: string; label: string; grams: number };
type FoodLike = { id: string; name: string; protein: number; servingG: number | null; servingLabel: string | null };
export const MAX_QUICK_FOODS = 8;

const product = (slug: string) => stableId(`product:${slug}`);
/** Beginstand tot de gebruiker zelf kiest. */
export const DEFAULT_QUICK_FOODS: QuickFood[] = [
  { foodId: product("griekse-yoghurt-0"), label: "Yoghurt", grams: 150 },
  { foodId: product("magere-kwark"), label: "Kwark", grams: 250 },
  { foodId: product("whey-eiwitpoeder"), label: "Scoop whey", grams: 30 },
  { foodId: product("ei"), label: "Ei", grams: 55 },
];

const PLURAL: Record<string, string> = { ei: "eieren", schep: "scheppen", schaaltje: "schaaltjes", portie: "porties", stuk: "stuks", snee: "sneeën", plak: "plakken", glas: "glazen", eetlepel: "eetlepels" };
/** "2 eieren, 110 g" als de hoeveelheid uit hele porties bestaat, anders alleen het gewicht. */
export function portionText(grams: number, servingG: number | null, label: string | null): string {
  const weight = `${String(round(grams, 1)).replace(".", ",")} g`, n = servingG ? grams / servingG : 0;
  if (!label || !Number.isInteger(n) || n < 1 || (n > 1 && !PLURAL[label])) return weight;
  return `${n} ${n === 1 ? label : PLURAL[label]}, ${weight}`;
}

/** De snelknoppen met hun eiwit. Producten die niet meer bestaan, vallen weg. */
export function quickFoods(saved: QuickFood[] | null, foods: FoodLike[], eatenToday: { foodId: string | null }[] = []) {
  const byId = new Map(foods.map((f) => [f.id, f]));
  return (saved ?? DEFAULT_QUICK_FOODS).flatMap((q) => {
    const f = byId.get(q.foodId);
    return f ? [{ ...q, name: f.name, protein: round((f.protein * q.grams) / 100, 1), portion: portionText(q.grams, f.servingG, f.servingLabel), today: eatenToday.filter((e) => e.foodId === q.foodId).length }] : [];
  });
}
export type QuickFoodView = ReturnType<typeof quickFoods>[number];
