import { and, asc, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema as s } from "@/db";
import { withoutDishes, type QuickFood } from "@/lib/domain/quick-foods";
import { ownOrShared } from "./queries";

/** Alle producten met favoriet en laatst gebruikte hoeveelheid. Klein genoeg om in de browser te doorzoeken. */
export const foodLibrary = cache(async (profileId: string, buttons: QuickFood[] | null) => {
  const [foods, fav, used] = await Promise.all([
    db.select().from(s.foods).where(and(ownOrShared(s.foods.profileId, profileId), isNull(s.foods.archivedAt))).orderBy(asc(s.foods.name)),
    db.select({ id: s.foodFavorites.foodId }).from(s.foodFavorites).where(eq(s.foodFavorites.profileId, profileId)),
    db.select({ id: s.mealEntries.foodId, grams: sql<number>`(array_agg(${s.mealEntries.grams} order by ${s.mealEntries.id} desc))[1]::float8`, at: sql<string>`max(${s.mealEntries.localDate})`, n: sql<number>`count(*)::int` })
      .from(s.mealEntries).where(and(eq(s.mealEntries.profileId, profileId), sql`${s.mealEntries.foodId} is not null`, sql`${s.mealEntries.localDate} > current_date - 60`)).groupBy(s.mealEntries.foodId),
  ]);
  const f = new Set(fav.map((x) => x.id)), u = new Map(used.map((x) => [x.id, x]));
  return withoutDishes(foods.map((x) => ({ id: x.id, name: x.name, protein: x.protein, kcal: x.kcal, carbs: x.carbs, fat: x.fat, servingG: x.servingG, servingLabel: x.servingLabel, own: x.profileId !== null, favorite: f.has(x.id), lastGrams: u.get(x.id)?.grams ?? null, lastUsed: u.get(x.id)?.at ?? null, uses: u.get(x.id)?.n ?? 0 })), buttons);
});
export type Food = Awaited<ReturnType<typeof foodLibrary>>[number];

export const mealList = cache(async (profileId: string) =>
  (await db.query.meals.findMany({ where: eq(s.meals.profileId, profileId), orderBy: asc(s.meals.name), with: { items: { with: { food: true } } } }))
    .map((m) => ({ id: m.id, name: m.name, protein: m.items.reduce((n, i) => n + (i.food.protein * i.grams) / 100, 0), kcal: m.items.reduce((n, i) => n + ((i.food.kcal ?? 0) * i.grams) / 100, 0), items: m.items.map((i) => ({ id: i.id, name: i.food.name, grams: i.grams })) })));
export type Meal = Awaited<ReturnType<typeof mealList>>[number];

export const dayEntries = (profileId: string, date: string) =>
  db.select({ id: s.mealEntries.id, name: s.mealEntries.name, grams: s.mealEntries.grams, protein: s.mealEntries.protein, kcal: s.mealEntries.kcal, carbs: s.mealEntries.carbs, fat: s.mealEntries.fat, foodId: s.mealEntries.foodId, origin: s.mealEntries.origin, createdAt: s.mealEntries.createdAt })
    .from(s.mealEntries).where(and(eq(s.mealEntries.profileId, profileId), eq(s.mealEntries.localDate, date))).orderBy(desc(s.mealEntries.createdAt), desc(s.mealEntries.id));
export type Entry = Awaited<ReturnType<typeof dayEntries>>[number];

/** Wat er sinds `from` per dag is gegeten, voor de patronen bij Voeding. */
export const entriesSince = (profileId: string, from: string) =>
  db.select({ date: s.mealEntries.localDate, name: s.mealEntries.name, foodId: s.mealEntries.foodId, protein: s.mealEntries.protein, createdAt: s.mealEntries.createdAt }).from(s.mealEntries).where(and(eq(s.mealEntries.profileId, profileId), gte(s.mealEntries.localDate, from))).orderBy(asc(s.mealEntries.localDate));
