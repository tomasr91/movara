import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { liftsByExercise } from "@/lib/domain/insights";
import { workSets } from "@/lib/domain/strength";
import type { Ctx } from "./context";
import { lifts } from "./queries";

export type LastTime = { date: string; sets: { w: number; r: number }[] };
/** Sessie met per oefening de vorige prestatie. */
export async function sessionData(ctx: Ctx, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const w = await db.query.workouts.findFirst({ where: and(eq(s.workouts.id, id), eq(s.workouts.profileId, ctx.profileId)), with: { exercises: { orderBy: asc(s.workoutExercises.position), with: { sets: { orderBy: asc(s.workoutSets.setNumber) } } } } });
  if (!w) return null;
  const last: Record<string, LastTime> = {}, by = liftsByExercise((await lifts(ctx.profileId)).filter((l) => l.workoutId !== w.id));
  for (const [id, h] of by) { const l = h.at(-1)!; last[id] = { date: l.date, sets: workSets(l).map((x) => ({ w: x.weightKg, r: x.reps })) }; }
  return { workout: w, last };
}
