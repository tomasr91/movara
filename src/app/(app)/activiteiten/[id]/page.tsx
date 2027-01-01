import { Pencil } from "lucide-react";
import Link from "~/link";
import { notFound } from "~/navigation";
import { DeleteActivity } from "@/components/delete-activity";
import { SportIcon } from "@/components/icons";
import { RouteMap } from "@/components/route-map";
import { Card, KeyValues, LinkButton, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { pace, totals } from "@/lib/domain/activity-stats";
import { addDays, timeInZone } from "@/lib/domain/dates";
import { e1rm } from "@/lib/domain/strength";
import type { Category, PaceUnit } from "@/lib/domain/types";
import { clock, dateLong, dateRelative, dec, duration, int, kg, km, paceText, signed } from "@/lib/format";
import { recordLabel, recordValue, SOURCE_LABEL } from "@/lib/labels";
import { activityDetail } from "@/server/activity";
import { getContext } from "@/server/context";
import { records, sportActivities } from "@/server/queries";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) { const a = await activityDetail((await params).id); return { title: a?.title ?? a?.type.name ?? "Activiteit" }; }

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext(), a = await activityDetail((await params).id);
  if (!a) notFound();
  const m = a.metrics, unit = a.type.paceUnit as PaceUnit | null, p = pace(a.durationS, a.distanceM, unit), w = a.workout, category = a.type.category as Category, loose = !!a.externalId?.startsWith("sets:");
  const [recs, all] = await Promise.all([records(ctx.profileId), sportActivities(ctx.profileId)]), prs = recs.filter((r) => r.activityId === a.id && r.previous !== null);
  const peers = all.filter((x) => x.typeId === a.typeId && x.id !== a.id && x.date < a.localDate && x.date >= addDays(a.localDate, -90)), done = (w?.exercises ?? []).filter((e) => !e.skipped && e.sets.some((x) => x.completed));
  const avg = peers.length >= 3 ? { d: totals(peers).seconds / peers.length, m: totals(peers).meters / peers.length } : null, avgPace = avg?.m ? pace(avg.d, avg.m, unit) : null;
  const splits = m?.gpsOff ? [] : (m?.splits ?? []), slow = Math.max(...splits.map((x) => x.seconds / x.km)), fast = Math.min(...splits.map((x) => x.seconds / x.km));
  return (
    <>
      <PageHeader back={{ href: a.localDate === ctx.today ? "/activiteiten" : `/activiteiten?dag=${a.localDate}`, label: "Activiteiten" }} title={a.title ?? a.type.name} sub={<span className="first-letter:uppercase inline-block">{dateLong(a.localDate)}, {timeInZone(a.startedAt, a.timezone)} uur</span>} actions={<><SportIcon icon={a.type.icon} category={category} /></>} />
      <Stats>
        {a.distanceM ? <Stat label="Afstand" value={km(a.distanceM)} note={m?.gpsOff ? "Schatting" : undefined} /> : null}
        {!loose && !done.length && <Stat label="Duur" value={duration(a.durationS)} />}
        {p !== null && unit && !m?.gpsOff && <Stat label={unit === "km_h" ? "Snelheid" : "Tempo"} value={paceText(p, unit)} />}
        {done.length > 0 && <><Stat label="Werksets" value={done.reduce((n, e) => n + e.sets.filter((x) => x.completed && !x.isWarmup).length, 0)} /><Stat label="Oefeningen" value={done.length} /></>}
        {m?.avgHr ? <Stat label="Hartslag" value={m.avgHr} unit="bpm" note={m.maxHr ? `Maximaal ${m.maxHr}` : undefined} /> : null}
        {m?.elevationM ? <Stat label="Hoogtemeters" value={int(m.elevationM)} unit="m" /> : null}
        {m?.calories ? <Stat label="Calorieën" value={int(m.calories)} unit="kcal" note="Schatting van de bron" /> : null}
      </Stats>
      {m?.gpsOff && <p className="mt-3 text-sm text-fg-2">De gps van je horloge werkte niet goed. Afstand en tempo tellen daarom niet mee in je tips en records. Tijd en hartslag wel.</p>}
      {loose && <p className="mt-3 text-sm text-fg-2">Deze sets tellen mee voor je spieren en je kracht, maar niet als aparte training.</p>}
      {!a.countsAsSport && <p className="mt-3 text-sm text-fg-2">Dit is dagelijkse beweging en telt niet als sportmoment. De ondergrens voor wandelingen stel je in bij <Link href="/instellingen" className="underline underline-offset-4">Instellingen</Link>.</p>}

      {prs.length > 0 && <Section title={prs.length === 1 ? "Persoonlijk record" : "Persoonlijke records"}><Rows>{prs.map((r) => <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3"><span><span className="block font-medium">{r.exerciseName ?? recordLabel(r.kind)}</span>{r.exerciseName && <span className="text-sm text-fg-2">{recordLabel(r.kind)}</span>}</span><span className="figure text-right">{recordValue(r.kind, r.value)}<span className="block text-sm font-normal text-fg-2">was {recordValue(r.kind, r.previous!)}</span></span></div>)}</Rows></Section>}

      {avg && category !== "strength" && <Section title="Vergeleken met jezelf" sub={`Gemiddelde van ${peers.length} keer ${a.type.name.toLowerCase()} in de 90 dagen ervoor`}><Card><KeyValues rows={[
        { label: "Duur", value: `${signed((a.durationS - avg.d) / 60, 0)} min` }, ...(a.distanceM && !m?.gpsOff && avg.m ? [{ label: "Afstand", value: `${signed((a.distanceM - avg.m) / 1000)} km` }] : []),
        ...(p !== null && !m?.gpsOff && avgPace && unit ? [{ label: unit === "km_h" ? "Snelheid" : "Tempo", value: unit === "km_h" ? `${signed(p - avgPace)} km/u` : `${Math.abs(Math.round(p - avgPace))} sec ${p < avgPace ? "sneller" : "langzamer"}` }] : []),
      ]} /></Card></Section>}

      {done.length > 0 && <Section title="Oefeningen"><div className="space-y-3">{done.map((e) => { const best = Math.max(0, ...e.sets.filter((x) => x.completed && !x.isWarmup).map((x) => (e.exercise.loadType === "bodyweight" ? 0 : e1rm(x.weightKg, x.reps) ?? 0))); return (
        <Card key={e.id} className="p-4 sm:p-4">
          <div className="flex items-baseline justify-between gap-3"><Link href={`/training/oefeningen/${e.exerciseId}`} className="font-semibold hover:underline">{e.exercise.name}</Link>{best > 0 && <span className="figure shrink-0 text-sm text-fg-2">1RM ca. {dec(best)} kg</span>}</div>
          {e.replacedExerciseId && <p className="text-sm text-fg-2">In plaats van {a.replacedNames.get(e.replacedExerciseId)}</p>}
          <ol className="mt-2 divide-y">{e.sets.filter((x) => x.completed).map((x, n) => <li key={x.id} className="figure flex items-baseline gap-3 py-1.5"><span className="w-14 text-sm font-normal text-fg-3">{x.isWarmup ? "Warm" : `Set ${n + 1 - e.sets.filter((y) => y.isWarmup && y.completed && y.setNumber < x.setNumber).length}`}</span><span className="flex-1">{x.weightKg > 0 ? `${kg(x.weightKg)} × ${x.reps}` : `${x.reps} herh.`}</span>{x.rir !== null && <span className="text-sm font-normal text-fg-2">RIR {x.rir}</span>}</li>)}</ol>
          {e.notes && <p className="mt-2 text-sm text-fg-2">{e.notes}</p>}
        </Card>); })}</div>
        {w!.exercises.some((e) => e.skipped) && <p className="mt-3 text-sm text-fg-2">Overgeslagen: {w!.exercises.filter((e) => e.skipped).map((e) => e.exercise.name).join(", ")}.</p>}
      </Section>}

      {splits.length > 0 && <Section title="Splits"><Card><ol className="space-y-1.5">{splits.map((x, n) => { const sp = x.seconds / x.km; return (
        <li key={n} className="grid grid-cols-[2.75rem_1fr_3.25rem_4.25rem] items-center gap-2"><span className="text-sm text-fg-2">{x.km >= 0.99 ? `km ${n + 1}` : `${dec(x.km, 2)}`}</span>
          <span className="h-5 overflow-hidden rounded-[4px] bg-track/60"><span className="block h-full rounded-r-[4px]" style={{ width: `${slow === fast ? 80 : 45 + ((slow - sp) / (slow - fast)) * 55}%`, background: `var(--c-${category})`, opacity: sp === fast ? 1 : 0.62 }} /></span>
          <span className="figure text-right">{clock(sp)}</span><span className="figure whitespace-nowrap text-right text-sm font-normal text-fg-2">{x.hr ? `${x.hr} bpm` : ""}</span></li>); })}</ol><p className="mt-3 text-2xs text-fg-3">Langere balk is sneller. De snelste kilometer is donkerder.</p></Card></Section>}

      {m?.route && m.route.length > 1 && <Section title="Route"><RouteMap points={m.route} color={`var(--c-${category})`} /></Section>}
      {(a.notes || w?.notes) && <Section title="Notitie"><p className="whitespace-pre-wrap">{a.notes ?? w?.notes}</p></Section>}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <p className="text-sm text-fg-2">Bron: {SOURCE_LABEL[a.source.kind]}{a.editedAt && `, door jou aangepast ${dateRelative(a.editedAt.toISOString().slice(0, 10), ctx.today).toLowerCase()}`}</p>
        <div className="flex gap-2">{w ? <LinkButton href={`/training/sessie/${w.id}`}>Sets aanpassen</LinkButton> : null}<LinkButton href={`/activiteiten/${a.id}/bewerken`}>{!w && <Pencil />}Bewerken</LinkButton><DeleteActivity id={a.id} /></div>
      </div>
    </>
  );
}
