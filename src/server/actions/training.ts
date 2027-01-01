import { and, count, eq, inArray, isNull, like } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s, type Tx } from "@/db";
import { isDay, zonedToUtc } from "@/lib/domain/dates";
import { stableId, uuidv7 } from "@/lib/uuid";
import { action, UserError } from "../action";
import { sourceId } from "../context";
import { ownOrShared } from "../queries";
import { rebuildRecords } from "../records";

const SessionInput = z.object({
  id: z.uuid(), client: z.string().max(64), revision: z.number().int().min(0), notes: z.string().max(2000),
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
  await tx.update(s.workouts).set({ revision, syncClient: i.client, notes: i.notes || null }).where(eq(s.workouts.id, w.id));
  await rebuildRecords(tx, ctx.profileId);
  return { status: "ok" as const, revision };
}), { revalidate: false });

/**
 * Voegt één set toe voor een oefening buiten EGYM. Alle losse sets van een dag vormen samen één kleine training, los van die
 * uit EGYM, zodat het ophalen daarvan ze nooit overschrijft.
 */
export const addSet = action(z.object({
  exerciseId: z.uuid("Kies een oefening."), date: z.string().refine(isDay, "Kies een geldige datum."),
  weightKg: z.number("Vul een gewicht in.").min(0, "Gewicht kan niet negatief zijn.").max(1000, "Dit gewicht is te hoog."), reps: z.number("Vul je herhalingen in.").int("Vul hele herhalingen in.").min(1, "Vul je herhalingen in.").max(500, "Dit zijn te veel herhalingen."),
}), async (i, ctx) => db.transaction(async (tx) => {
  if (i.date > ctx.today) throw new UserError("Kies vandaag of een eerdere dag.");
  const [e] = await tx.select({ id: s.exercises.id }).from(s.exercises).where(and(eq(s.exercises.id, i.exerciseId), ownOrShared(s.exercises.profileId, ctx.profileId)));
  if (!e) throw new UserError("Kies een oefening.");
  const source = await sourceId(tx, ctx.profileId, "workout"), externalId = `sets:${i.date}`, activityId = stableId(`activiteit:${source}:${externalId}`), workoutId = stableId(`training:${source}:${externalId}`), rowId = stableId(`${workoutId}:${e.id}`);
  const [type] = await tx.select({ id: s.activityTypes.id }).from(s.activityTypes).where(and(eq(s.activityTypes.slug, "krachttraining"), isNull(s.activityTypes.profileId)));
  const startedAt = i.date === ctx.today ? new Date() : zonedToUtc(i.date, "12:00", ctx.tz), title = "Zelf toegevoegde sets";
  const [old] = await tx.select({ deletedAt: s.activities.deletedAt }).from(s.activities).where(eq(s.activities.id, activityId));
  // Gooide je deze dag eerder weg, dan komen de oude sets niet terug.
  if (old?.deletedAt) await tx.delete(s.activities).where(eq(s.activities.id, activityId));
  await tx.insert(s.activities).values({ id: activityId, profileId: ctx.profileId, typeId: type.id, sourceId: source, externalId, title, startedAt, timezone: ctx.tz, localDate: i.date, durationS: SET_SECONDS }).onConflictDoNothing();
  await tx.insert(s.workouts).values({ id: workoutId, profileId: ctx.profileId, activityId, name: title, status: "completed", startedAt, finishedAt: startedAt }).onConflictDoNothing();
  const rows = await tx.select({ id: s.workoutExercises.id, position: s.workoutExercises.position }).from(s.workoutExercises).where(eq(s.workoutExercises.workoutId, workoutId));
  if (!rows.some((r) => r.id === rowId)) await tx.insert(s.workoutExercises).values({ id: rowId, workoutId, exerciseId: e.id, position: Math.max(-1, ...rows.map((r) => r.position)) + 1 });
  const nums = await tx.select({ n: s.workoutSets.setNumber }).from(s.workoutSets).where(eq(s.workoutSets.workoutExerciseId, rowId)), id = uuidv7();
  await tx.insert(s.workoutSets).values({ id, workoutExerciseId: rowId, setNumber: Math.max(0, ...nums.map((x) => x.n)) + 1, weightKg: i.weightKg, reps: i.reps, completed: true });
  await fitLoose(tx, workoutId, activityId);
  await rebuildRecords(tx, ctx.profileId);
  return { id };
}));

export const removeSet = action(z.object({ id: z.uuid() }), async (i, ctx) => db.transaction(async (tx) => {
  const [x] = await tx.select({ workoutId: s.workouts.id, activityId: s.activities.id, rowId: s.workoutExercises.id }).from(s.workoutSets)
    .innerJoin(s.workoutExercises, eq(s.workoutExercises.id, s.workoutSets.workoutExerciseId)).innerJoin(s.workouts, eq(s.workouts.id, s.workoutExercises.workoutId)).innerJoin(s.activities, eq(s.activities.id, s.workouts.activityId))
    .where(and(eq(s.workoutSets.id, i.id), eq(s.workouts.profileId, ctx.profileId), like(s.activities.externalId, "sets:%")));
  if (!x) throw new UserError("Deze set bestaat niet meer.");
  await tx.delete(s.workoutSets).where(eq(s.workoutSets.id, i.id));
  if (!(await tx.$count(s.workoutSets, eq(s.workoutSets.workoutExerciseId, x.rowId)))) await tx.delete(s.workoutExercises).where(eq(s.workoutExercises.id, x.rowId));
  await fitLoose(tx, x.workoutId, x.activityId);
  await rebuildRecords(tx, ctx.profileId);
}));

/** Ongeveer twee minuten per set, met rust. Zonder sets verdwijnt de training. */
const SET_SECONDS = 120;
async function fitLoose(tx: Tx, workoutId: string, activityId: string) {
  const [{ n }] = await tx.select({ n: count() }).from(s.workoutSets).innerJoin(s.workoutExercises, eq(s.workoutExercises.id, s.workoutSets.workoutExerciseId)).where(eq(s.workoutExercises.workoutId, workoutId));
  if (n) await tx.update(s.activities).set({ durationS: n * SET_SECONDS }).where(eq(s.activities.id, activityId));
  else await tx.delete(s.activities).where(eq(s.activities.id, activityId));
}
