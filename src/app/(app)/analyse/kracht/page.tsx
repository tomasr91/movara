import Link from "next/link";
import { ChartCard, SimpleBars, Sparkline } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { AnalyseTabs } from "@/components/tabs";
import { Badge, Empty, LinkButton, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { inRange, totals } from "@/lib/domain/activity-stats";
import { addDays, buckets, parsePeriod, PERIOD_DESCRIPTION } from "@/lib/domain/dates";
import { liftsByExercise } from "@/lib/domain/insights";
import { performance, progress, stagnation, workSets } from "@/lib/domain/strength";
import { dateRelative, dec, int, pct } from "@/lib/format";
import { recordLabel, recordValue } from "@/lib/labels";
import { getContext } from "@/server/context";
import { lifts, records, sportActivities } from "@/server/queries";

export const metadata = { title: "Kracht" };
export default async function Strength({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const ctx = await getContext(), { today } = ctx, [l, recs, acts] = await Promise.all([lifts(ctx.profileId), records(ctx.profileId), sportActivities(ctx.profileId)]), period = parsePeriod((await searchParams).periode);
  if (!l.length) return <><PageHeader title="Kracht" /><AnalyseTabs /><Empty title="Nog geen krachttraining" text="Na een paar trainingen zie je hier per oefening of je sterker wordt." action={<LinkButton href="/instellingen/integraties" variant="primary">COMMIT koppelen</LinkButton>} /></>;
  const bs = buckets(period, today, l[0].date), str = acts.filter((a) => a.category === "strength"), now = totals(inRange(str, addDays(today, -27), today)), before = totals(inRange(str, addDays(today, -55), addDays(today, -28)));
  const vol = bs.map((b) => ({ key: b.key, label: b.label, long: b.long, value: Math.round(str.filter((a) => a.date >= b.start && a.date <= b.end).reduce((n, a) => n + (a.volumeKg ?? 0), 0)) })), sets = bs.map((b) => ({ key: b.key, label: b.label, long: b.long, value: l.filter((x) => x.date >= b.start && x.date <= b.end).reduce((n, x) => n + workSets(x).length, 0) }));
  const rows = [...liftsByExercise(l).values()].filter((h) => h.at(-1)!.date > addDays(today, -56)).map((h) => ({ h, p: progress(h, today), s: stagnation(h), pts: h.filter((x) => x.date >= addDays(today, -84)).map(performance).filter((x): x is number => x !== null) })).sort((a, b) => (b.p?.change ?? -9) - (a.p?.change ?? -9)), prs = recs.filter((r) => r.exerciseId && r.previous !== null).slice(0, 8);
  return (
    <>
      <PageHeader title="Kracht" /><AnalyseTabs />
      <Stats><Stat label="Trainingen" value={now.count} note={`4 weken, ervoor ${before.count}`} /><Stat label="Volume per week" value={int(now.volumeKg / 4)} unit="kg" note={before.volumeKg ? `${pct(now.volumeKg / before.volumeKg - 1)} t.o.v. 4 weken ervoor` : undefined} /><Stat label="Vooruit" value={rows.filter((r) => (r.p?.change ?? 0) >= 0.02 && !r.s?.stalled).length} unit={`van ${rows.length}`} note="oefeningen, 12 weken" /><Stat label="Staat stil" value={rows.filter((r) => r.s?.stalled).length} note="4 weken of langer" /></Stats>
      <Section title="Per oefening" sub="Geschatte 1RM of herhalingen, laatste 12 weken"><Rows>{rows.map(({ h, p, s, pts }) => { const e = h[0]; return (
        <Link key={e.exerciseId} href={`/training/oefeningen/${e.exerciseId}`} className="grid grid-cols-[1fr_auto_5rem] items-center gap-3 px-4 py-3 hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{e.exerciseName}</span><span className="block text-2xs text-fg-3">{s?.stalled ? `${Math.floor(s.days / 7)} weken geen verbetering` : s ? `Beste ${dateRelative(s.bestDate, today).toLowerCase()}` : "Nog te weinig trainingen voor een trend"}</span></span><Sparkline values={pts} color="var(--c-strength)" className="w-16 sm:w-[98px]" /><span className="figure text-right">{pts.length ? `${dec(pts.at(-1)!)}${e.bodyweight ? "" : " kg"}` : ""}<span className="block text-sm font-normal text-fg-2">{p ? pct(p.change) : ""}</span></span></Link>); })}</Rows></Section>
      <Section title="Trainingsbelasting"><PeriodFilter value={period} /><div className="grid gap-4 lg:grid-cols-2"><ChartCard title="Volume" sub={PERIOD_DESCRIPTION[period]} table={{ head: ["Periode", "Kg"], rows: vol.map((v) => [v.long, int(v.value)]) }}><SimpleBars data={vol} unit="volume" color="var(--c-strength)" /></ChartCard><ChartCard title="Werksets" sub={PERIOD_DESCRIPTION[period]} table={{ head: ["Periode", "Sets"], rows: sets.map((v) => [v.long, v.value]) }}><SimpleBars data={sets} unit="sets" color="var(--c-strength)" /></ChartCard></div></Section>
      {prs.length > 0 && <Section title="Persoonlijke records"><Rows>{prs.map((r) => <Link key={r.id} href={`/activiteiten/${r.activityId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{r.exerciseName}</span><span className="flex items-center gap-2 text-sm text-fg-2">{recordLabel(r.kind)}{r.kind === "e1rm" && <Badge>Schatting</Badge>}</span></span><span className="figure shrink-0 text-right">{recordValue(r.kind, r.value)}<span className="block text-sm font-normal text-fg-2">{dateRelative(r.date, today)}</span></span></Link>)}</Rows></Section>}
    </>
  );
}
