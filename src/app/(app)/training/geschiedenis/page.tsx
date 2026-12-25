import { ActivityItem } from "@/components/activity-row";
import { TrainingTabs } from "@/components/tabs";
import { Empty, PageHeader, Rows, Section } from "@/components/ui";
import { monthLong } from "@/lib/format";
import { getContext } from "@/server/context";
import { sportActivities } from "@/server/queries";

export const metadata = { title: "Trainingsgeschiedenis" };
export default async function History() {
  const ctx = await getContext(), rows = (await sportActivities(ctx.profileId)).filter((a) => a.category === "strength"), months = [...new Set(rows.map((r) => r.date.slice(0, 7)))].slice(0, 12);
  return <><PageHeader title="Trainingsgeschiedenis" /><TrainingTabs />{rows.length ? months.map((m) => { const r = rows.filter((x) => x.date.startsWith(m)); return <Section key={m} title={monthLong(`${m}-01`).replace(/^./, (c) => c.toUpperCase())} sub={`${r.length} trainingen`}><Rows>{r.map((a) => <ActivityItem key={a.id} a={a} today={ctx.today} />)}</Rows></Section>; }) : <Empty title="Nog geen trainingen" text="Afgeronde krachttrainingen verschijnen hier." />}{rows.length > 0 && months.length === 12 && <p className="mt-6 text-sm text-fg-2">Oudere trainingen vind je bij Alle activiteiten.</p>}</>;
}
