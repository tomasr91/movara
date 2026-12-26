import { Shell } from "@/components/nav";
import { getContext } from "@/server/context";
import { activeWorkout } from "@/server/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext(), active = await activeWorkout(ctx.profileId);
  return (
    <Shell data={{
      isDemo: ctx.isDemo, today: ctx.today, weight: ctx.weight?.kg ?? null,
      active: active && { ...active, startedAt: active.startedAt.toISOString(), pausedAt: active.pausedAt?.toISOString() ?? null },
    }}>{children}</Shell>
  );
}
