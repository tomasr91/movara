import { MuscleAttention } from "@/components/muscle-attention";
import { AnalyseTabs } from "@/components/tabs";
import { PageHeader } from "@/components/ui";
import { muscleAttention } from "@/lib/domain/muscle-attention";
import { getContext } from "@/server/context";
import { lifts, sportActivities } from "@/server/queries";

export const metadata = { title: "Analyse" };
export default async function Analyse() {
  const ctx = await getContext(), [activities, l] = await Promise.all([sportActivities(ctx.profileId), lifts(ctx.profileId)]);
  return <><PageHeader title="Analyse" /><AnalyseTabs /><MuscleAttention {...muscleAttention(activities, l, ctx.today)} /></>;
}
