import Link from "next/link";
import { notFound } from "next/navigation";
import { BodyMap, exerciseLevel } from "@/components/body-map";
import { ChartCard, SimpleBars, Trend } from "@/components/charts";
import { Badge, Card, Empty, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { performance, progress, suggest, summarize, workSets } from "@/lib/domain/strength";
import { MUSCLE_LABEL } from "@/lib/domain/types";
import { dateRelative, dateShort, dec, pct } from "@/lib/format";
import { recordLabel, recordValue } from "@/lib/labels";
import { getContext } from "@/server/context";
import { exerciseLibrary, lifts, records } from "@/server/queries";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) { const ctx = await getContext(), { id } = await params; return { title: (await exerciseLibrary(ctx.profileId)).find((e) => e.id === id)?.name ?? "Oefening" }; }
export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext(), { id } = await params, [lib, all, recs] = await Promise.all([exerciseLibrary(ctx.profileId), lifts(ctx.profileId), records(ctx.profileId)]), e = lib.find((x) => x.id === id);
  if (!e) notFound();
  const h = all.filter((l) => l.exerciseId === id), last = h.at(-1), pr = ["weight", "e1rm", "reps"].map((k) => recs.find((r) => r.exerciseId === id && r.kind === k)).filter((r) => !!r), prog = progress(h, ctx.today);
  const perf = h.map((l) => ({ id: l.activityId, date: l.date, value: performance(l) })).filter((p): p is { id: string; date: string; value: number } => p.value !== null), vol = h.map((l) => ({ key: l.workoutId, label: dateShort(l.date), long: dateShort(l.date), value: summarize(l).volume })).slice(-20);
  const sug = last ? suggest(h, { repMin: last.repMin ?? 8, repMax: last.repMax ?? 12, targetRir: last.targetRir }) : null, alts = e.alternatives.map((s) => lib.find((x) => x.slug === s)).filter((x) => !!x);
  return (
    <>
      <PageHeader title={e.name} back={{ href: "/training/oefeningen", label: "Oefeningen" }} sub={`${e.equipment}, ${e.compound ? "samengestelde oefening" : "isolatieoefening"}`} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr] lg:items-start">
        <Card><div className="mx-auto max-w-60"><BodyMap level={exerciseLevel(e)} /></div><dl className="mt-4 space-y-1 text-sm"><div className="flex gap-2"><dt className="flex w-20 items-center gap-1.5 text-fg-2"><span className="size-2.5 rounded-[3px] bg-accent" />Primair</dt><dd className="font-medium">{e.primary.map((m) => MUSCLE_LABEL[m]).join(", ")}</dd></div>{e.secondary.length > 0 && <div className="flex gap-2"><dt className="flex w-20 items-center gap-1.5 text-fg-2"><span className="size-2.5 rounded-[3px] bg-accent opacity-45" />Helpt mee</dt><dd>{e.secondary.map((m) => MUSCLE_LABEL[m]).join(", ")}</dd></div>}</dl></Card>
        <Card><h2 className="mb-3 font-semibold">Uitvoering</h2>{e.instructions.length ? <ol className="space-y-3">{e.instructions.map((s, i) => <li key={i} className="flex gap-3"><span className="figure grid size-6 shrink-0 place-items-center rounded-md bg-raised text-sm">{i + 1}</span><span>{s}</span></li>)}</ol> : <p className="text-fg-2">Eigen oefening zonder beschrijving.</p>}
          {alts.length > 0 && <div className="mt-5 border-t pt-4"><h3 className="mb-2 text-sm font-medium text-fg-2">Alternatieven</h3><ul className="flex flex-wrap gap-2">{alts.map((a) => <li key={a.id}><Link href={`/training/oefeningen/${a.id}`} className="inline-flex h-9 items-center rounded-lg border px-3 text-sm font-medium hover:bg-raised">{a.name}</Link></li>)}</ul></div>}</Card>
      </div>
      {!h.length ? <div className="mt-8"><Empty title="Nog niet gedaan" text="Na je eerste training met deze oefening zie je hier je records en progressie." /></div> : <>
        <Section title="Jouw prestaties"><Stats>{pr.map((r) => <Stat key={r.id} label={recordLabel(r.kind)} value={recordValue(r.kind, r.value)} note={dateRelative(r.date, ctx.today)} />)}{prog && <Stat label="Ontwikkeling" value={pct(prog.change)} note="laatste 12 weken" />}</Stats></Section>
        {sug && <Card className="mt-4"><p className="text-sm text-fg-2">Volgende keer</p><p className="font-semibold">{sug.title}</p><p className="text-fg-2">{sug.reason}</p></Card>}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ChartCard title={e.bodyweight ? "Meeste herhalingen" : "Geschatte 1RM"} sub="Per training, alles" table={{ head: ["Datum", e.bodyweight ? "Herhalingen" : "1RM"], rows: [...perf].reverse().map((p) => [dateShort(p.date), dec(p.value)]) }}><Trend data={perf} unit={e.bodyweight ? "reps" : "kg"} color="var(--c-strength)" valueLabel={e.bodyweight ? "Beste set" : "1RM"} href="/activiteiten/" /></ChartCard>
          {vol.some((v) => v.value) && <ChartCard title="Volume" sub="Gewicht × herhalingen, laatste 20 keer" table={{ head: ["Datum", "Kg"], rows: [...vol].reverse().map((v) => [v.long, dec(v.value, 0)]) }}><SimpleBars data={vol} unit="volume" color="var(--c-strength)" /></ChartCard>}
        </div>
        <Section title="Geschiedenis"><Rows>{[...h].reverse().slice(0, 12).map((l) => { const rec = recs.some((r) => r.activityId === l.activityId && r.exerciseId === id && r.previous !== null); return <Link key={l.workoutId} href={`/activiteiten/${l.activityId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span className="flex shrink-0 items-center gap-2">{dateRelative(l.date, ctx.today)}{rec && <Badge>Record</Badge>}</span><span className="figure text-right text-sm">{workSets(l).map((s) => (s.weightKg ? `${dec(s.weightKg, 2)}×${s.reps}` : s.reps)).join("  ")}</span></Link>; })}</Rows></Section>
        <p className="mt-3 text-sm text-fg-3">De 1RM is een schatting op basis van sets tot en met 12 herhalingen (formule van Epley), geen gemeten maximum.</p>
      </>}
    </>
  );
}
