"use server";
import { and, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { authConfig, createSession, secretEquals, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";
import { isDay } from "@/lib/domain/dates";
import { fitnessLine } from "@/lib/domain/fitness";
import { GOALS, MUSCLE_IDS } from "@/lib/domain/types";
import { action, UserError } from "../action";
import { recountWalks } from "../activities";
import { MODE_COOKIE, loadContext } from "../context";
import { fillDemo } from "../demo";
import { syncGarmin } from "../integrations/garmin";
import { sportActivities } from "../queries";
import { rebuildRecords } from "../records";
import { deleteProfile } from "../wipe";

const cookieBase = { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" } as const;

export async function login(_: { error: string } | null, form: FormData): Promise<{ error: string }> {
  const cfg = authConfig(), to = String(form.get("naar") ?? "/");
  if (cfg.mode === "password") {
    // Vaste vertraging remt gokken af.
    await new Promise((r) => setTimeout(r, 700));
    if (!(await secretEquals(String(form.get("password") ?? ""), cfg.password))) return { error: "Dit wachtwoord klopt niet." };
    (await cookies()).set(SESSION_COOKIE, await createSession(cfg.secret), { ...cookieBase, maxAge: SESSION_DAYS * 86_400 });
  }
  redirect(/^\/(?![/\\])/.test(to) ? to : "/");
}
export async function logout() { (await cookies()).delete(SESSION_COOKIE); redirect("/login"); }

export const setDemoMode = action(z.object({ on: z.boolean() }), async (i) => {
  if (i.on) { if (!(await loadContext(true)).isDemo) await fillDemo(); (await cookies()).set(MODE_COOKIE, "demo", { ...cookieBase, maxAge: 30 * 86_400 }); }
  else (await cookies()).delete(MODE_COOKIE);
});

export const saveSettings = action(z.object({
  name: z.string().trim().max(60), birthYear: z.number().int().min(1900, "Controleer je geboortejaar.").max(new Date().getFullYear(), "Controleer je geboortejaar.").nullable(), heightCm: z.number().min(100, "Controleer je lengte.").max(250, "Controleer je lengte.").nullable(),
  timezone: z.string().refine((t) => { try { new Intl.DateTimeFormat("nl", { timeZone: t }); return true; } catch { return false; } }, "Onbekende tijdzone."),
  trackCalories: z.boolean(), calorieGoal: z.number().int().min(800, "Controleer je caloriedoel.").max(8000, "Controleer je caloriedoel.").nullable(),
  walkMinMinutes: z.number().int().min(0).max(240), walkMinKm: z.number().min(0).max(50), longWalkKm: z.number().min(1).max(100), defaultRestSeconds: z.number().int().min(0).max(900), aiEnabled: z.boolean(),
}), async ({ name, birthYear, heightCm, ...set }, ctx) => db.transaction(async (tx) => {
  await tx.update(s.userProfiles).set({ name, birthYear, heightCm }).where(eq(s.userProfiles.id, ctx.profileId));
  const [settings] = await tx.update(s.userSettings).set(set).where(eq(s.userSettings.profileId, ctx.profileId)).returning();
  if (settings.walkMinKm !== ctx.settings.walkMinKm || settings.walkMinMinutes !== ctx.settings.walkMinMinutes) await recountWalks(tx, { ...ctx, settings });
}));

/* ------------------------------------------------------------------- Doelen */

const times = z.number().int().min(0).max(7);
export const saveWeekGoal = action(z.object({ strength: times, cardio: times }).refine((g) => g.strength + g.cardio > 0, "Kies minstens één keer kracht of cardio."), async (g, ctx) => {
  await db.update(s.userSettings).set({ weekStrength: g.strength, weekCardio: g.cardio }).where(eq(s.userSettings.profileId, ctx.profileId));
});

const EASY = "Kies een hartslag tussen 90 en 200.";
/** Leeg: weer de zones van Garmin. */
export const saveEasyHr = action(z.object({ easyHr: z.number().int(EASY).min(90, EASY).max(200, EASY).nullable() }), async (i, ctx) => {
  await db.update(s.userSettings).set(i).where(eq(s.userSettings.profileId, ctx.profileId));
});

/** Het conditiedoel bij de lijn op Analyse. Er is er hooguit één. */
export const saveFitnessGoal = action(z.object({ target: z.number("Vul een doel in.").min(20, "Kies een VO2 max tussen 20 en 90.").max(90, "Kies een VO2 max tussen 20 en 90."), deadline: z.string().refine(isDay, "Kies een geldige datum.").nullable() }), async (i, ctx) => {
  const mine = and(eq(s.userGoals.profileId, ctx.profileId), eq(s.userGoals.kind, "vo2max"), isNull(s.userGoals.archivedAt)), [old] = await db.select({ id: s.userGoals.id }).from(s.userGoals).where(mine);
  if (old) await db.update(s.userGoals).set(i).where(mine);
  else await db.insert(s.userGoals).values({ ...i, kind: "vo2max", startValue: fitnessLine(await sportActivities(ctx.profileId), ctx.today).at(-1)?.value ?? null, profileId: ctx.profileId });
});
/** Wat bij Instellingen, Doelen per regel te wijzigen is. Alleen wat je meegeeft verandert. */
export const saveAims = action(z.object({
  primaryGoal: z.enum(GOALS), focusMuscles: z.array(z.enum(MUSCLE_IDS)), weekMinutes: z.number("Vul minuten in.").int("Vul hele minuten in.").min(0).max(1500, "Controleer het aantal minuten."),
  maxReps: z.number("Vul een aantal in.").int("Vul een heel getal in.").min(5, "Kies tussen 5 en 20 herhalingen.").max(20, "Kies tussen 5 en 20 herhalingen."),
  proteinMode: z.enum(["auto", "manual"]), proteinPerKg: z.number().min(0.8, "Kies tussen 0,8 en 3 gram per kilo.").max(3, "Kies tussen 0,8 en 3 gram per kilo.").nullable(), proteinManualG: z.number().int("Vul hele grammen in.").min(30, "Controleer je eiwitdoel.").max(400, "Controleer je eiwitdoel.").nullable(),
}).partial().refine((v) => v.proteinMode !== "manual" || v.proteinManualG, "Vul je eigen eiwitdoel in."), async ({ primaryGoal, ...set }, ctx) => db.transaction(async (tx) => {
  if (primaryGoal) await tx.update(s.userProfiles).set({ primaryGoal }).where(eq(s.userProfiles.id, ctx.profileId));
  if (Object.keys(set).length) await tx.update(s.userSettings).set(set).where(eq(s.userSettings.profileId, ctx.profileId));
}));

/* ----------------------------------------------------------- Gegevensbeheer */

export const syncGarminNow = action(z.object({ days: z.number().int().min(1).max(1825) }), async (i, ctx) => {
  try { return await syncGarmin(ctx, i.days); } catch (e) { throw new UserError((e as Error).message); }
});
export const recalculate = action(z.object({}), async (_, ctx) => { await db.transaction((tx) => rebuildRecords(tx, ctx.profileId)); });
export const wipeData = action(z.object({ confirm: z.literal("WIS ALLES", "Typ WIS ALLES om te bevestigen.") }), async (_, ctx) => db.transaction(async (tx) => {
  await deleteProfile(tx, ctx.profileId);
  if (ctx.isDemo) (await cookies()).delete(MODE_COOKIE);
  else { const [p] = await tx.insert(s.userProfiles).values({ id: ctx.profileId, isDemo: false }).returning({ id: s.userProfiles.id }); await tx.insert(s.userSettings).values({ profileId: p.id }); }
}));
