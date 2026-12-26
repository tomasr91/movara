import { Play } from "lucide-react";
import { ActivityItem } from "@/components/activity-row";
import { StartButton } from "@/components/start-button";
import { TrainingTabs } from "@/components/tabs";
import { Card, Empty, LinkButton, PageHeader, Rows, Section } from "@/components/ui";
import { monthLong } from "@/lib/format";
import { getContext } from "@/server/context";
import { activeWorkout, sportActivities } from "@/server/queries";

export const metadata = { title: "Krachttraining" };
export default async function Training() {
  const ctx = await getContext(), [active, all] = await Promise.all([activeWorkout(ctx.profileId), sportActivities(ctx.profileId)]);
  const rows = all.filter((a) => a.category === "strength"), months = [...new Set(rows.map((r) => r.date.slice(0, 7)))].slice(0, 12), start = <StartButton><Play />Start training</StartButton>;
  return (
    <>
      <PageHeader title="Krachttraining" actions={!active && rows.length > 0 ? start : undefined} />
      <TrainingTabs />
      {active && <Card className="mb-4 flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-sm text-fg-2">Bezig</p><p className="truncate font-semibold">{active.name}</p></div><LinkButton href={`/training/sessie/${active.id}`} variant="primary">Verder</LinkButton></Card>}
      {!rows.length && <Empty title="Nog geen trainingen" text="Start een training en kies onderweg je oefeningen. Je sets en gewichten staan daarna hier." action={active ? undefined : start} />}
      {months.map((m) => { const r = rows.filter((x) => x.date.startsWith(m)); return <Section key={m} title={monthLong(`${m}-01`).replace(/^./, (c) => c.toUpperCase())} sub={`${r.length} ${r.length === 1 ? "training" : "trainingen"}`}><Rows>{r.map((a) => <ActivityItem key={a.id} a={a} today={ctx.today} />)}</Rows></Section>; })}
      {months.length === 12 && <p className="mt-6 text-sm text-fg-2">Oudere trainingen vind je bij Alle activiteiten.</p>}
    </>
  );
}
