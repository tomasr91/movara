import { notFound } from "next/navigation";
import { PlanEditor } from "@/components/plan-editor";
import { PageHeader } from "@/components/ui";
import { getContext } from "@/server/context";
import { exerciseLibrary, plans } from "@/server/queries";

export const metadata = { title: "Schema" };
export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, ctx = await getContext(), [lib, ps] = await Promise.all([exerciseLibrary(ctx.profileId), plans(ctx.profileId)]), p = id === "nieuw" ? null : ps.find((x) => x.id === id);
  if (p === undefined) notFound();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={p ? "Schema bewerken" : "Nieuw schema"} back={{ href: "/training", label: "Schema's" }} />
      <PlanEditor library={lib} defaultRest={ctx.settings.defaultRestSeconds} initial={p ? { id: p.id, name: p.name, weekdays: p.weekdays, exercises: p.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets, repMin: e.repMin, repMax: e.repMax, targetRir: e.targetRir, targetWeightKg: e.targetWeightKg, restSeconds: e.restSeconds })) } : { name: "", weekdays: [], exercises: [] }} />
    </div>
  );
}
