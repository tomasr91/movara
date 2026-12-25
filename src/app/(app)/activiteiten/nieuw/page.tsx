import { ActivityForm } from "@/components/forms/activity-form";
import { ImportFiles } from "@/components/forms/import-files";
import { PageHeader, Section } from "@/components/ui";
import { isDay, timeInZone } from "@/lib/domain/dates";
import { getContext } from "@/server/context";
import { activityTypes, sportActivities } from "@/server/queries";

export const metadata = { title: "Activiteit toevoegen" };
export default async function NewActivity({ searchParams }: { searchParams: Promise<{ datum?: string }> }) {
  const ctx = await getContext(), [types, recent, q] = await Promise.all([activityTypes(ctx.profileId), sportActivities(ctx.profileId), searchParams]);
  const typeId = recent.find((a) => a.category !== "strength")?.typeId ?? types.find((t) => t.category === "run")?.id ?? types[0].id;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Activiteit toevoegen" back={{ href: "/activiteiten", label: "Activiteiten" }} />
      <ActivityForm today={ctx.today} types={types} initial={{ typeId, date: isDay(q.datum) && q.datum <= ctx.today ? q.datum : ctx.today, time: timeInZone(new Date(), ctx.tz), duration: "", distance: "", title: "", notes: "", avgHr: "", maxHr: "", calories: "", elevation: "" }} />
      <Section title="Uit een bestand" sub="Export van je horloge of een andere app, met route en splits"><ImportFiles /></Section>
    </div>
  );
}
