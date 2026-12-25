import { notFound } from "next/navigation";
import { ActivityForm } from "@/components/forms/activity-form";
import { PageHeader } from "@/components/ui";
import { timeInZone } from "@/lib/domain/dates";
import { clock, inputNum } from "@/lib/format";
import { activityDetail } from "@/server/activity";
import { getContext } from "@/server/context";
import { activityTypes } from "@/server/queries";

export const metadata = { title: "Activiteit bewerken" };
export default async function EditActivity({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext(), a = await activityDetail((await params).id);
  if (!a) notFound();
  const types = await activityTypes(ctx.profileId), m = a.metrics;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Activiteit bewerken" back={{ href: `/activiteiten/${a.id}`, label: a.title ?? a.type.name }} sub={a.source.kind === "manual" || a.source.kind === "workout" ? undefined : "Jouw correctie blijft staan bij een volgende synchronisatie."} />
      <ActivityForm today={ctx.today} types={types.some((t) => t.id === a.typeId) ? types : [a.type, ...types]} initial={{ id: a.id, typeId: a.typeId, date: a.localDate, time: timeInZone(a.startedAt, a.timezone), duration: clock(a.durationS), distance: inputNum(a.distanceM === null ? null : a.distanceM / 1000), title: a.title ?? "", notes: a.notes ?? "", avgHr: inputNum(m?.avgHr), maxHr: inputNum(m?.maxHr), calories: inputNum(m?.calories), elevation: inputNum(m?.elevationM) }} />
    </div>
  );
}
