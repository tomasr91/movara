import { MuscleAttention } from "@/components/muscle-attention";
import { PageHeader } from "@/components/ui";
import { muscleAttention } from "@/lib/domain/muscle-attention";
import { strengthTrends } from "@/lib/domain/strength-tests";
import { getContext } from "@/server/context";
import { lifts, sportActivities, strengthTests } from "@/server/queries";

export const metadata = { title: "Analyse" };
export default async function Analyse() {
  const ctx = await getContext(), [activities, l, tests] = await Promise.all([sportActivities(ctx.profileId), lifts(ctx.profileId), strengthTests(ctx.profileId)]);
  return <><PageHeader title="Analyse" /><MuscleAttention {...muscleAttention(activities, l, ctx.today)} trends={strengthTrends(tests, ctx.today)} /></>;
}
