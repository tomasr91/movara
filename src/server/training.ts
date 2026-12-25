import "server-only";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { liftsByExercise } from "@/lib/domain/insights";
import { suggest, workSets, type Suggestion } from "@/lib/domain/strength";
import type { Ctx } from "./context";
import { lifts } from "./queries";

export const lastPerformed = cache(async (profileId: string) =>
  new Map((await db.select({ planId: s.workouts.planId, date: sql<string>`max(${s.activities.localDate})` }).from(s.workouts).innerJoin(s.activities, eq(s.activities.id, s.workouts.activityId))
    .where(and(eq(s.workouts.profileId, profileId), isNotNull(s.workouts.planId), sql`${s.activities.deletedAt} is null`)).groupBy(s.workouts.planId)).map((r) => [r.planId!, r.date])));
export const archivedPlans = (profileId: string) => db.select({ id: s.workoutPlans.id, name: s.workoutPlans.name }).from(s.workoutPlans).where(and(eq(s.workoutPlans.profileId, profileId), isNotNull(s.workoutPlans.archivedAt))).orderBy(desc(s.workoutPlans.archivedAt));

export type ExerciseInfo = { last: { date: string; sets: { w: number; r: number }[] } | null; suggestion: Suggestion };
/** Sessie met per oefening de vorige prestatie en een voorstel voor vandaag. */
export async function sessionData(ctx: Ctx, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const w = await db.query.workouts.findFirst({ where: and(eq(s.workouts.id, id), eq(s.workouts.profileId, ctx.profileId)), with: { exercises: { orderBy: asc(s.workoutExercises.position), with: { sets: { orderBy: asc(s.workoutSets.setNumber) } } } } });
  if (!w) return null;
  const info: Record<string, ExerciseInfo> = {}, by = liftsByExercise((await lifts(ctx.profileId)).filter((l) => l.workoutId !== w.id));
  for (const [eid, h] of by) {
    const e = w.exercises.find((x) => x.exerciseId === eid), l = h.at(-1)!;
    info[eid] = { last: { date: l.date, sets: workSets(l).map((x) => ({ w: x.weightKg, r: x.reps })) }, suggestion: suggest(h, { repMin: e?.repMin ?? l.repMin ?? 8, repMax: e?.repMax ?? l.repMax ?? 12, targetRir: e?.targetRir ?? l.targetRir, targetWeightKg: e?.targetWeightKg }) };
  }
  return { workout: w, info };
}
