import { GoalActions, NewGoal } from "@/components/goal-client";
import { GoalRow } from "@/components/goal-row";
import { Card, Empty, PageHeader, Section } from "@/components/ui";
import { getContext } from "@/server/context";
import { goalViews, type GoalView } from "@/server/goals";
import { exerciseLibrary, lifts } from "@/server/queries";

export const metadata = { title: "Doelen" };
export default async function Goals() {
  const ctx = await getContext(), [g, lib, l] = await Promise.all([goalViews(ctx), exerciseLibrary(ctx.profileId), lifts(ctx.profileId)]), used = new Set(l.map((x) => x.exerciseId));
  const ex = lib.map((e) => ({ id: e.id, name: e.name, bodyweight: e.bodyweight })).sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id))), item = (x: GoalView) => <Card key={x.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><GoalRow g={x} /></div><GoalActions g={x} /></Card>;
  const r = g.filter((x) => x.type === "recurring"), o = g.filter((x) => x.type === "outcome");
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Doelen" actions={g.length ? <NewGoal exercises={ex} /> : undefined} />
      {!g.length ? <Empty title="Nog geen doelen" text="Kies iets wat je wilt volhouden, zoals drie keer per week kracht, of iets wat je wilt bereiken, zoals 10 km hardlopen." action={<NewGoal exercises={ex} />} /> : <>{r.length > 0 && <Section title="Volhouden"><div className="space-y-3">{r.map(item)}</div></Section>}{o.length > 0 && <Section title="Bereiken"><div className="space-y-3">{o.map(item)}</div></Section>}</>}
      <p className="mt-6 text-sm text-fg-3">Je eiwitdoel en hoofddoel stel je in bij Instellingen.</p></div>
  );
}
