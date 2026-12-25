import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getContext } from "./context";

/** Eén activiteit met alles wat erbij hoort. */
export const activityDetail = cache(async (id: string) => {
  const ctx = await getContext();
  if (!z.uuid().safeParse(id).success) return null;
  const a = await db.query.activities.findFirst({ where: and(eq(s.activities.id, id), eq(s.activities.profileId, ctx.profileId), isNull(s.activities.deletedAt)), with: { type: true, source: true, metrics: true, workout: { with: { exercises: { orderBy: asc(s.workoutExercises.position), with: { exercise: true, sets: { orderBy: asc(s.workoutSets.setNumber) } } } } } } });
  if (!a) return null;
  const replaced = (a.workout?.exercises ?? []).map((e) => e.replacedExerciseId).filter((x): x is string => !!x);
  const names = replaced.length ? new Map((await db.select({ id: s.exercises.id, name: s.exercises.name }).from(s.exercises).where(inArray(s.exercises.id, replaced))).map((r) => [r.id, r.name])) : new Map<string, string>();
  return { ...a, replacedNames: names };
});
