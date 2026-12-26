import { ActivityItem } from "@/components/activity-row";
import { TrainingTabs } from "@/components/tabs";
import { Card, Empty, LinkButton, PageHeader, Rows, Section } from "@/components/ui";
import { monthLong } from "@/lib/format";
import { getContext } from "@/server/context";
import { activeWorkout, sportActivities } from "@/server/queries";

export const metadata = { title: "Krachttraining" };
export default async function Training() {
  const ctx = await getContext(), [active, all] = await Promise.all([activeWorkout(ctx.profileId), sportActivities(ctx.profileId)]);
  const rows = all.filter((a) => a.category === "strength"), months = [...new Set(rows.map((r) => r.date.slice(0, 7)))].slice(0, 12);
  return (
    <>
      <PageHeader title="Krachttraining" />
      <TrainingTabs />
      {active && <Card className="mb-4 flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-sm text-fg-2">Bezig</p><p className="truncate font-semibold">{active.name}</p></div><LinkButton href={`/training/sessie/${active.id}`} variant="primary">Verder</LinkButton></Card>}
      {!rows.length && <Empty title="Nog geen trainingen" text="Trainingen uit COMMIT komen hier met al je sets. Je kunt ook zelf een krachttraining toevoegen, zonder sets." action={<div className="flex flex-wrap justify-center gap-2"><LinkButton href="/activiteiten/nieuw" variant="primary">Activiteit toevoegen</LinkButton><LinkButton href="/instellingen/integraties">Integraties</LinkButton></div>} />}
      {months.map((m) => { const r = rows.filter((x) => x.date.startsWith(m)); return <Section key={m} title={monthLong(`${m}-01`).replace(/^./, (c) => c.toUpperCase())} sub={`${r.length} ${r.length === 1 ? "training" : "trainingen"}`}><Rows>{r.map((a) => <ActivityItem key={a.id} a={a} today={ctx.today} />)}</Rows></Section>; })}
      {months.length === 12 && <p className="mt-6 text-sm text-fg-2">Oudere trainingen vind je bij Alle activiteiten.</p>}
    </>
  );
}
