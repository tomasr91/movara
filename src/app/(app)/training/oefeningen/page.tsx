import { ExerciseList } from "@/components/exercise-list";
import { TrainingTabs } from "@/components/tabs";
import { PageHeader } from "@/components/ui";
import { getContext } from "@/server/context";
import { exerciseLibrary, lifts } from "@/server/queries";

export const metadata = { title: "Oefeningen" };
export default async function Exercises() {
  const ctx = await getContext(), [lib, l] = await Promise.all([exerciseLibrary(ctx.profileId), lifts(ctx.profileId)]), count = new Map<string, number>();
  for (const x of l) count.set(x.exerciseId, (count.get(x.exerciseId) ?? 0) + 1);
  return <><PageHeader title="Oefeningen" sub={`${lib.length} oefeningen met uitvoering en alternatieven`} /><TrainingTabs /><ExerciseList library={lib} counts={Object.fromEntries(count)} /></>;
}
