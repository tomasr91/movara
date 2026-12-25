"use server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { slugify } from "@/db/reference/foods";
import { dayInZone } from "@/lib/domain/dates";
import { MUSCLE_IDS } from "@/lib/domain/types";
import { uuidv7 } from "@/lib/uuid";
import { action, UserError } from "../action";
import { findDuplicate } from "../activities";
import { sourceId } from "../context";
import { exerciseLibrary, lifts, ownOrShared } from "../queries";
import { rebuildRecords } from "../records";

const Reps = z.object({ sets: z.number().int().min(1, "Minimaal 1 set.").max(20), repMin: z.number().int().min(1).max(100), repMax: z.number().int().min(1).max(100) });
const PlanInput = z.object({
  id: z.uuid().optional(), name: z.string().trim().min(1, "Geef je schema een naam.").max(80), weekdays: z.array(z.number().int().min(1).max(7)).max(7),
  exercises: z.array(Reps.extend({
    exerciseId: z.uuid(), targetRir: z.number().int().min(0).max(5).nullable(), targetWeightKg: z.number().min(0).max(1000).nullable(), restSeconds: z.number().int().min(0).max(900).nullable(),
  }).refine((e) => e.repMax >= e.repMin, "Het maximum aantal herhalingen moet minstens het minimum zijn.")).min(1, "Voeg minstens één oefening toe.").max(40),
});

export const savePlan = action(PlanInput, async (i, ctx) => db.transaction(async (tx) => {
  const ids = [...new Set(i.exercises.map((e) => e.exerciseId))];
  const known = await tx.select({ id: s.exercises.id }).from(s.exercises).where(and(inArray(s.exercises.id, ids), ownOrShared(s.exercises.profileId, ctx.profileId)));
  if (known.length !== ids.length) throw new UserError("Een van de oefeningen bestaat niet meer.");
  const row = { name: i.name, weekdays: [...new Set(i.weekdays)].sort() };
  let id = i.id;
  if (id) {
    const [p] = await tx.update(s.workoutPlans).set(row).where(and(eq(s.workoutPlans.id, id), eq(s.workoutPlans.profileId, ctx.profileId))).returning({ id: s.workoutPlans.id });
    if (!p) throw new UserError("Dit schema bestaat niet meer.");
    await tx.delete(s.workoutPlanExercises).where(eq(s.workoutPlanExercises.planId, id));
  } else [{ id }] = await tx.insert(s.workoutPlans).values({ ...row, profileId: ctx.profileId }).returning({ id: s.workoutPlans.id });
  await tx.insert(s.workoutPlanExercises).values(i.exercises.map((e, position) => ({ ...e, planId: id!, position })));
  return { id: id! };
}));

export const duplicatePlan = action(z.object({ id: z.uuid() }), async (i, ctx) => db.transaction(async (tx) => {
  const p = await tx.query.workoutPlans.findFirst({ where: and(eq(s.workoutPlans.id, i.id), eq(s.workoutPlans.profileId, ctx.profileId)), with: { exercises: true } });
  if (!p) throw new UserError("Dit schema bestaat niet meer.");
  const [n] = await tx.insert(s.workoutPlans).values({ profileId: ctx.profileId, name: `${p.name} (kopie)`, weekdays: [] }).returning({ id: s.workoutPlans.id });
  if (p.exercises.length) await tx.insert(s.workoutPlanExercises).values(p.exercises.map((e) => ({ ...e, id: uuidv7(), planId: n.id })));
  return n;
}));

export const archivePlan = action(z.object({ id: z.uuid(), restore: z.boolean().default(false) }), async (i, ctx) => {
  await db.update(s.workoutPlans).set({ archivedAt: i.restore ? null : new Date() }).where(and(eq(s.workoutPlans.id, i.id), eq(s.workoutPlans.profileId, ctx.profileId)));
});

/** Start een training. De planning wordt gekopieerd en de vorige sets worden alvast ingevuld. */
export const startWorkout = action(z.object({ planId: z.uuid().nullable() }), async (i, ctx) => {
  const [busy] = await db.select({ id: s.workouts.id }).from(s.workouts).where(and(eq(s.workouts.profileId, ctx.profileId), eq(s.workouts.status, "active")));
  if (busy) return { id: busy.id, resumed: true };
  const plan = i.planId ? await db.query.workoutPlans.findFirst({ where: and(eq(s.workoutPlans.id, i.planId), eq(s.workoutPlans.profileId, ctx.profileId)), with: { exercises: { orderBy: (e, { asc }) => asc(e.position) } } }) : null;
  if (i.planId && !plan) throw new UserError("Dit schema bestaat niet meer.");
  const history = await lifts(ctx.profileId);
  const id = await db.transaction(async (tx) => {
    const [w] = await tx.insert(s.workouts).values({ profileId: ctx.profileId, planId: plan?.id ?? null, name: plan?.name ?? "Vrije training", startedAt: new Date() }).returning({ id: s.workouts.id });
    for (const [position, e] of (plan?.exercises ?? []).entries()) {
      const [we] = await tx.insert(s.workoutExercises).values({
        workoutId: w.id, exerciseId: e.exerciseId, position, targetSets: e.sets, repMin: e.repMin, repMax: e.repMax, targetRir: e.targetRir, targetWeightKg: e.targetWeightKg, restSeconds: e.restSeconds,
      }).returning({ id: s.workoutExercises.id });
      const last = history.filter((h) => h.exerciseId === e.exerciseId).at(-1)?.sets.filter((x) => !x.isWarmup) ?? [];
      await tx.insert(s.workoutSets).values(Array.from({ length: e.sets }, (_, n) => {
        const p = last[Math.min(n, last.length - 1)];
        return { workoutExerciseId: we.id, setNumber: n + 1, weightKg: p?.weightKg ?? e.targetWeightKg ?? 0, reps: p?.reps ?? e.repMin };
      }));
    }
    return w.id;
  });
  return { id, resumed: false };
});

const SessionInput = z.object({
  id: z.uuid(), client: z.string().max(64), revision: z.number().int().min(0), notes: z.string().max(2000), paused: z.boolean(), pausedSeconds: z.number().int().min(0).max(172_800),
  exercises: z.array(z.object({
    id: z.uuid(), exerciseId: z.uuid(), replacedExerciseId: z.uuid().nullable(), skipped: z.boolean(), notes: z.string().max(500),
    targetSets: z.number().int().nullable(), repMin: z.number().int().nullable(), repMax: z.number().int().nullable(), targetRir: z.number().int().nullable(), targetWeightKg: z.number().nullable(), restSeconds: z.number().int().nullable(),
    sets: z.array(z.object({
      id: z.uuid(), weightKg: z.number().min(0).max(1000), reps: z.number().int().min(0).max(500), rir: z.number().int().min(0).max(10).nullable(), isWarmup: z.boolean(), completed: z.boolean(), notes: z.string().max(300),
    })).max(50),
  })).max(60),
});
export type SessionPayload = z.input<typeof SessionInput>;

/**
 * Bewaart de hele sessie in één keer. Idempotent, dus veilig te herhalen als
 * de verbinding wegviel. Een ouder tabblad kan nieuwere invoer niet overschrijven.
 */
export const syncWorkout = action(SessionInput, async (i, ctx) => db.transaction(async (tx) => {
  const [w] = await tx.select().from(s.workouts).where(and(eq(s.workouts.id, i.id), eq(s.workouts.profileId, ctx.profileId))).for("update");
  if (!w) return { status: "gone" as const };
  if (w.syncClient && w.syncClient !== i.client && w.revision > i.revision) return { status: "conflict" as const };
  const ids = [...new Set(i.exercises.flatMap((e) => [e.exerciseId, ...(e.replacedExerciseId ? [e.replacedExerciseId] : [])]))];
  if (ids.length) {
    const known = await tx.select({ id: s.exercises.id }).from(s.exercises).where(and(inArray(s.exercises.id, ids), ownOrShared(s.exercises.profileId, ctx.profileId)));
    if (known.length !== ids.length) throw new UserError("Een van de oefeningen bestaat niet meer.");
  }
  await tx.delete(s.workoutExercises).where(eq(s.workoutExercises.workoutId, w.id));
  if (i.exercises.length) {
    await tx.insert(s.workoutExercises).values(i.exercises.map((e, position) => ({ ...e, sets: undefined, workoutId: w.id, position, notes: e.notes || null })));
    const sets = i.exercises.flatMap((e) => e.sets.map((x, n) => ({ ...x, workoutExerciseId: e.id, setNumber: n + 1, notes: x.notes || null })));
    if (sets.length) await tx.insert(s.workoutSets).values(sets);
  }
  const revision = w.revision + 1;
  await tx.update(s.workouts).set({ revision, syncClient: i.client, notes: i.notes || null, pausedSeconds: i.pausedSeconds, pausedAt: i.paused ? (w.pausedAt ?? new Date()) : null }).where(eq(s.workouts.id, w.id));
  if (w.status === "completed") await rebuildRecords(tx, ctx.profileId);
  return { status: "ok" as const, revision };
}), { revalidate: false });

/** Rondt af: maakt de bijbehorende activiteit en werkt de records bij. */
export const finishWorkout = action(z.object({ id: z.uuid(), durationS: z.number().int().min(60).max(172_800) }), async (i, ctx) => db.transaction(async (tx) => {
  const [w] = await tx.select().from(s.workouts).where(and(eq(s.workouts.id, i.id), eq(s.workouts.profileId, ctx.profileId))).for("update");
  if (!w) throw new UserError("Deze training bestaat niet meer.");
  if (w.status === "completed") return { activityId: w.activityId! };
  const we = await tx.select({ id: s.workoutExercises.id }).from(s.workoutExercises).where(eq(s.workoutExercises.workoutId, w.id));
  const done = we.length ? await tx.select({ id: s.workoutSets.id }).from(s.workoutSets).where(and(inArray(s.workoutSets.workoutExerciseId, we.map((e) => e.id)), eq(s.workoutSets.completed, true))) : [];
  if (!done.length) throw new UserError("Vink eerst minstens één set af.");
  const [type] = await tx.select().from(s.activityTypes).where(and(eq(s.activityTypes.slug, "krachttraining"), isNull(s.activityTypes.profileId)));
  const [a] = await tx.insert(s.activities).values({
    profileId: ctx.profileId, typeId: type.id, sourceId: await sourceId(tx, ctx.profileId, "workout"), externalId: w.id, title: w.name, startedAt: w.startedAt, timezone: ctx.tz, localDate: dayInZone(w.startedAt, ctx.tz), durationS: i.durationS, notes: w.notes,
  }).returning({ id: s.activities.id });
  await tx.insert(s.activityMetrics).values({ activityId: a.id });
  // Stond dezelfde training al in de lijst via een horloge, dan wint deze met sets.
  const twin = await findDuplicate(tx, ctx.profileId, { id: a.id, category: "strength", startedAt: w.startedAt, durationS: i.durationS, distanceM: null });
  if (twin) {
    const [m] = await tx.select().from(s.activityMetrics).where(eq(s.activityMetrics.activityId, twin));
    if (m) await tx.update(s.activityMetrics).set({ avgHr: m.avgHr, maxHr: m.maxHr, calories: m.calories }).where(eq(s.activityMetrics.activityId, a.id));
    await tx.update(s.activities).set({ duplicateOf: a.id }).where(eq(s.activities.id, twin));
  }
  await tx.update(s.workouts).set({ status: "completed", finishedAt: new Date(), pausedAt: null, activityId: a.id }).where(eq(s.workouts.id, w.id));
  await rebuildRecords(tx, ctx.profileId);
  return { activityId: a.id };
}));

export const discardWorkout = action(z.object({ id: z.uuid() }), async (i, ctx) => {
  await db.delete(s.workouts).where(and(eq(s.workouts.id, i.id), eq(s.workouts.profileId, ctx.profileId), eq(s.workouts.status, "active")));
});

export const addExercise = action(z.object({
  name: z.string().trim().min(2, "Geef de oefening een naam.").max(60), equipment: z.string().trim().max(40).default("Overig"), bodyweight: z.boolean(), primary: z.array(z.enum(MUSCLE_IDS)).min(1, "Kies minstens één primaire spiergroep.").max(4), secondary: z.array(z.enum(MUSCLE_IDS)).max(6),
}), async (i, ctx) => {
  const slug = `eigen-${slugify(i.name)}`;
  if ((await exerciseLibrary(ctx.profileId)).some((e) => e.slug === slug || e.name.toLowerCase() === i.name.toLowerCase())) throw new UserError("Deze oefening bestaat al.");
  return db.transaction(async (tx) => {
    const [e] = await tx.insert(s.exercises).values({ profileId: ctx.profileId, slug, name: i.name, equipment: i.equipment || "Overig", loadType: i.bodyweight ? "bodyweight" : "weight", isCompound: i.primary.length + i.secondary.length > 1 }).returning({ id: s.exercises.id });
    await tx.insert(s.exerciseMuscleGroups).values([...i.primary.map((m) => ({ exerciseId: e.id, muscleId: m as string, role: "primary" })), ...i.secondary.filter((m) => !i.primary.includes(m)).map((m) => ({ exerciseId: e.id, muscleId: m as string, role: "secondary" }))]);
    return e;
  });
});
