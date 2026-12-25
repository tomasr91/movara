import { Play, Plus } from "lucide-react";
import Link from "next/link";
import { ArchivedPlans, PlanMenu } from "@/components/plan-menu";
import { StartButton } from "@/components/start-button";
import { TrainingTabs } from "@/components/tabs";
import { Badge, Card, Empty, LinkButton, PageHeader, Section } from "@/components/ui";
import { isoWeekday } from "@/lib/domain/dates";
import { dateRelative } from "@/lib/format";
import { getContext } from "@/server/context";
import { activeWorkout } from "@/server/queries";
import { archivedPlans, lastPerformed } from "@/server/training";
import { plans } from "@/server/queries";

export const metadata = { title: "Krachttraining" };
const DAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
export default async function Training() {
  const ctx = await getContext(), [ps, active, last, old] = await Promise.all([plans(ctx.profileId), activeWorkout(ctx.profileId), lastPerformed(ctx.profileId), archivedPlans(ctx.profileId)]), wd = isoWeekday(ctx.today);
  return (
    <>
      <PageHeader title="Krachttraining" actions={<LinkButton href="/training/schema/nieuw"><Plus />Schema</LinkButton>} />
      <TrainingTabs />
      {active && <Card className="mb-4 flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-sm text-fg-2">Bezig</p><p className="truncate font-semibold">{active.name}</p></div><LinkButton href={`/training/sessie/${active.id}`} variant="primary">Verder</LinkButton></Card>}
      {!ps.length ? <Empty title="Nog geen schema" text="Stel een schema samen met je vaste oefeningen, sets en herhalingen. Of begin direct met een vrije training." action={<><LinkButton href="/training/schema/nieuw" variant="primary">Schema maken</LinkButton>{!active && <StartButton planId={null} variant="secondary">Vrije training</StartButton>}</>} /> : (
        <div className="grid gap-4 lg:grid-cols-2">{ps.map((p) => { const l = last.get(p.id); return (
          <Card key={p.id} className="flex flex-col">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="flex flex-wrap items-center gap-2 text-lg"><Link href={`/training/schema/${p.id}`} className="hover:underline">{p.name}</Link>{p.weekdays.includes(wd) && <Badge>Vandaag</Badge>}</h2><p className="text-sm text-fg-2">{p.weekdays.length ? p.weekdays.map((d) => DAYS[d - 1]).join(", ") : "Geen vaste dag"}, {l ? `laatst ${dateRelative(l, ctx.today).toLowerCase()}` : "nog niet gedaan"}</p></div><PlanMenu id={p.id} name={p.name} /></div>
            <ul className="my-4 space-y-1.5">{p.exercises.map((e) => <li key={e.id} className="flex justify-between gap-3"><span className="truncate">{e.exercise.name}</span><span className="figure shrink-0 font-normal text-fg-2">{e.sets} × {e.repMin}–{e.repMax}</span></li>)}</ul>
            {!active && <StartButton planId={p.id} variant={p.weekdays.includes(wd) ? "primary" : "secondary"} className="mt-auto w-full"><Play />Start {p.name}</StartButton>}
          </Card>); })}
          {!active && <div className="grid place-items-center rounded-2xl border border-dashed border-line-strong p-6 text-center"><div><p className="font-medium">Vrije training</p><p className="mb-3 text-fg-2">Kies onderweg je oefeningen</p><StartButton planId={null} variant="secondary"><Play />Start</StartButton></div></div>}
        </div>)}
      {old.length > 0 && <Section title="Archief"><ArchivedPlans items={old} /></Section>}
    </>
  );
}
