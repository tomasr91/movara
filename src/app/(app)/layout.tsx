import { Shell } from "@/components/nav";
import { isoWeekday } from "@/lib/domain/dates";
import { getContext } from "@/server/context";
import { activeWorkout, plans } from "@/server/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext(), [active, ps] = await Promise.all([activeWorkout(ctx.profileId), plans(ctx.profileId)]), wd = isoWeekday(ctx.today);
  return (
    <Shell data={{
      isDemo: ctx.isDemo, today: ctx.today, weight: ctx.weight?.kg ?? null, plans: ps.map((p) => ({ id: p.id, name: p.name, sets: p.exercises.reduce((n, e) => n + e.sets, 0), today: p.weekdays.includes(wd) })),
      active: active && { ...active, startedAt: active.startedAt.toISOString(), pausedAt: active.pausedAt?.toISOString() ?? null },
    }}>{children}</Shell>
  );
}
