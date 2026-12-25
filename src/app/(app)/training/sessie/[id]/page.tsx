import { notFound } from "next/navigation";
import { SessionView } from "@/components/session";
import { inputNum } from "@/lib/format";
import { getContext } from "@/server/context";
import { exerciseLibrary } from "@/server/queries";
import { sessionData } from "@/server/training";

export const metadata = { title: "Training" };
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext(), [d, library] = await Promise.all([sessionData(ctx, (await params).id), exerciseLibrary(ctx.profileId)]);
  if (!d) notFound();
  const w = d.workout;
  return <SessionView library={library} info={d.info} today={ctx.today} defaultRest={ctx.settings.defaultRestSeconds} completed={w.status === "completed"} activityId={w.activityId} name={w.name} startedAt={w.startedAt.toISOString()} initial={{
    id: w.id, revision: w.revision, notes: w.notes ?? "", pausedAt: w.pausedAt?.toISOString() ?? null, pausedSeconds: w.pausedSeconds,
    exercises: w.exercises.map((e) => ({ id: e.id, exerciseId: e.exerciseId, replacedExerciseId: e.replacedExerciseId, skipped: e.skipped, notes: e.notes ?? "", targetSets: e.targetSets, repMin: e.repMin, repMax: e.repMax, targetRir: e.targetRir, targetWeightKg: e.targetWeightKg, restSeconds: e.restSeconds, sets: e.sets.map((x) => ({ id: x.id, w: inputNum(x.weightKg), r: String(x.reps), rir: x.rir, isWarmup: x.isWarmup, completed: x.completed, notes: x.notes ?? "" })) })),
  }} />;
}
