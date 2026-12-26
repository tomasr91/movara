"use server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s, type Tx } from "@/db";
import { isDay } from "@/lib/domain/dates";
import { DEFAULT_QUICK_FOODS, MAX_QUICK_FOODS, putQuickFood } from "@/lib/domain/quick-foods";
import { round } from "@/lib/domain/strength";
import { action, UserError } from "../action";
import type { Ctx } from "../context";
import { ownOrShared } from "../queries";

const day = z.string().refine(isDay, "Kies een geldige datum.");
const grams = z.number("Vul een hoeveelheid in.").gt(0, "Vul een hoeveelheid in.").max(5000, "Deze hoeveelheid is te groot.");
const macro = z.number().min(0).max(100, "Per 100 gram kan dit niet boven 100 liggen.").nullable();

/** Legt vast welk doel op deze dag gold. Vandaag volgt altijd het actuele doel. */
async function stampGoal(tx: Tx, ctx: Ctx, localDate: string) {
  const v = { proteinGoalG: ctx.protein.grams, calorieGoal: ctx.settings.calorieGoal };
  const q = tx.insert(s.dailyNutrition).values({ profileId: ctx.profileId, localDate, ...v });
  await (localDate === ctx.today ? q.onConflictDoUpdate({ target: [s.dailyNutrition.profileId, s.dailyNutrition.localDate], set: v }) : q.onConflictDoNothing());
}
const portion = (f: typeof s.foods.$inferSelect, g: number) => {
  const x = (v: number | null) => (v === null ? null : round((v * g) / 100, 1));
  return { foodId: f.id, name: f.name, grams: g, protein: x(f.protein)!, kcal: x(f.kcal), carbs: x(f.carbs), fat: x(f.fat) };
};
async function food(tx: Tx, ctx: Ctx, id: string) {
  const [f] = await tx.select().from(s.foods).where(and(eq(s.foods.id, id), ownOrShared(s.foods.profileId, ctx.profileId)));
  if (!f) throw new UserError("Dit product bestaat niet meer.");
  return f;
}

/** Zet een product met deze portie als knop bovenaan op Home. */
async function addButton(tx: Tx, ctx: Ctx, f: { id: string; name: string }, g: number) {
  const list = ctx.settings.quickFoods ?? DEFAULT_QUICK_FOODS;
  if (list.length >= MAX_QUICK_FOODS) throw new UserError("Je hebt het maximale aantal knoppen. Haal er eerst een weg.");
  await tx.update(s.userSettings).set({ quickFoods: putQuickFood(list, null, { foodId: f.id, label: f.name, grams: g, top: true }) }).where(eq(s.userSettings.profileId, ctx.profileId));
}

export const addEntry = action(z.object({ date: day, foodId: z.uuid(), grams, button: z.boolean() }), async (i, ctx) => db.transaction(async (tx) => {
  const f = await food(tx, ctx, i.foodId);
  const [e] = await tx.insert(s.mealEntries).values({ profileId: ctx.profileId, localDate: i.date, ...portion(f, i.grams) }).returning({ id: s.mealEntries.id, protein: s.mealEntries.protein });
  await stampGoal(tx, ctx, i.date);
  if (i.button) await addButton(tx, ctx, f, i.grams);
  return e;
}));

/** Nieuw product op het moment van eten: product, invoer op de dag en desgewenst een knop, in één keer. */
export const addNewFood = action(z.object({
  date: day, name: z.string().trim().min(2, "Geef het product een naam.").max(80), grams, protein: z.number("Vul het eiwit in.").min(0), kcal: z.number().min(0).nullable(), per: z.enum(["portion", "100"]), button: z.boolean(),
}), async (i, ctx) => db.transaction(async (tx) => {
  const per100 = (v: number) => (i.per === "100" ? v : (v / i.grams) * 100), protein = per100(i.protein), kcal = i.kcal === null ? null : per100(i.kcal);
  if (protein > 100) throw new UserError("Er kan niet meer eiwit in zitten dan de portie weegt.");
  if (kcal !== null && kcal > 950) throw new UserError("Per 100 gram kan dit niet boven 950 kcal liggen.");
  const [f] = await tx.insert(s.foods).values({ profileId: ctx.profileId, name: i.name, protein, kcal, servingG: i.grams, servingLabel: "portie" }).returning();
  const [e] = await tx.insert(s.mealEntries).values({ profileId: ctx.profileId, localDate: i.date, ...portion(f, i.grams) }).returning({ id: s.mealEntries.id, protein: s.mealEntries.protein });
  await stampGoal(tx, ctx, i.date);
  if (i.button) await addButton(tx, ctx, f, i.grams);
  return e;
}));

/** Een of meer vaste porties in één tik. Geeft de ids terug, zodat het ongedaan te maken is. */
export const addEntries = action(z.object({ date: day, items: z.array(z.object({ foodId: z.uuid(), grams })).min(1).max(50) }), async (i, ctx) => db.transaction(async (tx) => {
  const rows = [];
  for (const x of i.items) rows.push({ profileId: ctx.profileId, localDate: i.date, ...portion(await food(tx, ctx, x.foodId), x.grams) });
  const made = await tx.insert(s.mealEntries).values(rows).returning({ id: s.mealEntries.id });
  await stampGoal(tx, ctx, i.date);
  return { ids: made.map((m) => m.id) };
}));

/** Losse invoer, bijvoorbeeld "restaurant, 40 gram eiwit" */
export const addFreeEntries = action(z.object({
  date: day,
  items: z.array(z.object({ name: z.string().trim().min(1, "Geef een omschrijving.").max(120), grams: z.number().min(0).max(5000).nullable(), protein: z.number("Vul het eiwit in.").min(0).max(500, "Controleer het eiwit."), kcal: z.number().min(0).max(10_000).nullable() })).min(1).max(20),
}), async (i, ctx) => db.transaction(async (tx) => {
  await tx.insert(s.mealEntries).values(i.items.map((x) => ({ ...x, profileId: ctx.profileId, localDate: i.date, origin: "manual" })));
  await stampGoal(tx, ctx, i.date);
}));

export const updateEntry = action(z.object({ id: z.uuid(), grams }), async (i, ctx) => {
  const own = and(eq(s.mealEntries.id, i.id), eq(s.mealEntries.profileId, ctx.profileId));
  const [e] = await db.select().from(s.mealEntries).where(own);
  if (!e?.grams) throw new UserError("Deze invoer kan niet worden aangepast.");
  const f = i.grams / e.grams, x = (v: number | null) => (v === null ? null : round(v * f, 1));
  await db.update(s.mealEntries).set({ grams: i.grams, protein: x(e.protein)!, kcal: x(e.kcal), carbs: x(e.carbs), fat: x(e.fat) }).where(own);
});

export const deleteEntry = action(z.object({ id: z.uuid() }), async (i, ctx) => { await db.delete(s.mealEntries).where(and(eq(s.mealEntries.id, i.id), eq(s.mealEntries.profileId, ctx.profileId))); });

export const deleteEntries = action(z.object({ ids: z.array(z.uuid()).min(1).max(50) }), async (i, ctx) => { await db.delete(s.mealEntries).where(and(inArray(s.mealEntries.id, i.ids), eq(s.mealEntries.profileId, ctx.profileId))); });

export const toggleFavorite = action(z.object({ foodId: z.uuid(), on: z.boolean() }), async (i, ctx) => {
  if (i.on) await db.insert(s.foodFavorites).values({ profileId: ctx.profileId, foodId: i.foodId }).onConflictDoNothing();
  else await db.delete(s.foodFavorites).where(and(eq(s.foodFavorites.profileId, ctx.profileId), eq(s.foodFavorites.foodId, i.foodId)));
});

export const saveFood = action(z.object({
  id: z.uuid().optional(), name: z.string().trim().min(2, "Geef het product een naam.").max(80), protein: z.number("Vul het eiwit per 100 gram in.").min(0).max(100, "Per 100 gram kan dit niet boven 100 liggen."),
  kcal: z.number().min(0).max(950, "Per 100 gram kan dit niet boven 950 kcal liggen.").nullable(), carbs: macro, fat: macro, servingG: z.number().gt(0).max(5000).nullable(),
}), async ({ id, ...v }, ctx) => {
  const row = { ...v, servingLabel: v.servingG ? "portie" : null };
  if (id) {
    const [f] = await db.update(s.foods).set(row).where(and(eq(s.foods.id, id), eq(s.foods.profileId, ctx.profileId))).returning({ id: s.foods.id });
    if (!f) throw new UserError("Alleen eigen producten kun je aanpassen.");
    return f;
  }
  const [f] = await db.insert(s.foods).values({ ...row, profileId: ctx.profileId }).returning({ id: s.foods.id });
  return f;
});
export const archiveFood = action(z.object({ id: z.uuid() }), async (i, ctx) => { await db.update(s.foods).set({ archivedAt: new Date() }).where(and(eq(s.foods.id, i.id), eq(s.foods.profileId, ctx.profileId))); });

/** Bewaart producten van een dag als herbruikbare maaltijd. */
export const saveMeal = action(z.object({ name: z.string().trim().min(1, "Geef de maaltijd een naam.").max(60), entryIds: z.array(z.uuid()).min(1, "Kies minstens één product.") }), async (i, ctx) => db.transaction(async (tx) => {
  const rows = await tx.select({ foodId: s.mealEntries.foodId, grams: s.mealEntries.grams }).from(s.mealEntries).where(and(inArray(s.mealEntries.id, i.entryIds), eq(s.mealEntries.profileId, ctx.profileId)));
  const items = rows.filter((r): r is { foodId: string; grams: number } => !!r.foodId && !!r.grams);
  if (!items.length) throw new UserError("Een maaltijd kan alleen uit producten uit de lijst bestaan.");
  const [m] = await tx.insert(s.meals).values({ profileId: ctx.profileId, name: i.name }).returning({ id: s.meals.id });
  await tx.insert(s.mealItems).values(items.map((x) => ({ ...x, mealId: m.id })));
  return m;
}));
export const addMeal = action(z.object({ mealId: z.uuid(), date: day }), async (i, ctx) => db.transaction(async (tx) => {
  const m = await tx.query.meals.findFirst({ where: and(eq(s.meals.id, i.mealId), eq(s.meals.profileId, ctx.profileId)), with: { items: { with: { food: true } } } });
  if (!m?.items.length) throw new UserError("Deze maaltijd bestaat niet meer.");
  const made = await tx.insert(s.mealEntries).values(m.items.map((x) => ({ profileId: ctx.profileId, localDate: i.date, ...portion(x.food, x.grams) }))).returning({ id: s.mealEntries.id });
  await stampGoal(tx, ctx, i.date);
  return { ids: made.map((x) => x.id) };
}));
export const deleteMeal = action(z.object({ id: z.uuid() }), async (i, ctx) => { await db.delete(s.meals).where(and(eq(s.meals.id, i.id), eq(s.meals.profileId, ctx.profileId))); });

/** Alle knoppen op Home met hun vaste portie, ook die in het uitklapmenu. */
export const saveQuickFoods = action(z.object({ items: z.array(z.object({
  foodId: z.uuid(), label: z.string().trim().min(1, "Geef de knop een naam.").max(80), grams, top: z.boolean().optional(), daily: z.boolean().optional(), hidden: z.boolean().optional(), mine: z.boolean().optional(),
})).max(MAX_QUICK_FOODS) }), async (i, ctx) => {
  const known = i.items.length ? await db.select({ id: s.foods.id }).from(s.foods).where(and(inArray(s.foods.id, i.items.map((x) => x.foodId)), ownOrShared(s.foods.profileId, ctx.profileId))) : [], ids = new Set(known.map((f) => f.id));
  if (i.items.some((x) => !ids.has(x.foodId))) throw new UserError("Dit product bestaat niet meer.");
  await db.update(s.userSettings).set({ quickFoods: i.items }).where(eq(s.userSettings.profileId, ctx.profileId));
});
