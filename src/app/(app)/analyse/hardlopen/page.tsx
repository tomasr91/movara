import Link from "next/link";
import { ActivityItem } from "@/components/activity-row";
import { ChartCard, SimpleBars, Trend, type Unit } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { AnalyseTabs } from "@/components/tabs";
import { Empty, LinkButton, More, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { inMonth, inRange, inWeek, inYear, RUN_MARKS, series, totals } from "@/lib/domain/activity-stats";
import { movingAverage } from "@/lib/domain/body";
import { addDays, buckets, parsePeriod, PERIOD_DESCRIPTION } from "@/lib/domain/dates";
import { clock, dateRelative, dateShort, dec, km, signed } from "@/lib/format";
import { recordLabel, recordValue } from "@/lib/labels";
import { getContext } from "@/server/context";
import { records, sportActivities } from "@/server/queries";

export const metadata = { title: "Hardlopen" };
export default async function Running({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const ctx = await getContext(), { today } = ctx, [acts, recs] = await Promise.all([sportActivities(ctx.profileId), records(ctx.profileId)]), all = acts.filter((a) => a.category === "run"), period = parsePeriod((await searchParams).periode), color = "var(--c-run)", head = <><PageHeader title="Hardlopen" /><AnalyseTabs /></>;
  if (!all.length) return <>{head}<Empty title="Nog geen loop" text="Leg een loop vast of importeer een GPX-bestand. Met splits zie je ook je snelste kilometer." action={<LinkButton href="/activiteiten/nieuw" variant="primary">Loop toevoegen</LinkButton>} /></>;
  const bs = buckets(period, today, all.at(-1)!.date), rows = all.filter((a) => a.date >= bs[0].start), w = totals(inWeek(all, today)), m = totals(inMonth(all, today)), y = totals(inYear(all, today)), l4 = totals(inRange(all, addDays(today, -27), today)), p4 = totals(inRange(all, addDays(today, -55), addDays(today, -28))), pc = (t: typeof l4) => (t.meters ? t.seconds / (t.meters / 1000) : null), a4 = pc(l4), b4 = pc(p4);
  const bars = (metric: "count" | "km", title: string) => { const s = series(rows, bs, metric).map((p) => ({ key: p.key, label: p.label, long: p.long, value: p.total })); return <ChartCard title={title} sub={PERIOD_DESCRIPTION[period]} table={{ head: ["Periode", title], rows: s.map((p) => [p.long, dec(p.value)]) }}><SimpleBars data={s} unit={metric as Unit} color={color} /></ChartCard>; };
  const line = (v: (a: (typeof rows)[number]) => number | null) => { const pts = rows.map((a) => ({ id: a.id, date: a.date, value: v(a) })).filter((x): x is { id: string; date: string; value: number } => x.value !== null).reverse(), avg = movingAverage(pts, 28); return pts.map((p, i) => ({ ...p, raw: p.value, value: avg[i].value })); };
  const pace = line((a) => (a.distanceM && a.distanceM >= 1000 ? a.durationS / (a.distanceM / 1000) : null)), hr = line((a) => a.avgHr), best = ["run_distance", "run_pace_1000", ...RUN_MARKS.slice(1).map((x) => `run_pace_${x.m}`)].map((k) => recs.find((r) => r.kind === k)).filter((r) => !!r);
  return (
    <>
      {head}
      <Stats><Stat label="Deze week" value={km(w.meters)} note={`${w.count} keer`} /><Stat label="Deze maand" value={km(m.meters)} note={`${m.count} keer`} /><Stat label="Dit jaar" value={km(y.meters)} note={`${y.count} keer`} />{a4 && <Stat label="Gemiddeld tempo" value={clock(a4)} unit="/km" note={b4 ? `4 weken, ${signed(a4 - b4, 0)} sec t.o.v. ervoor` : "4 weken"} />}</Stats>
      <Section title="Ontwikkeling"><PeriodFilter value={period} /><div className="grid gap-4 lg:grid-cols-2">{bars("km", "Afstand")}
        <ChartCard title="Tempo" sub="Gemiddelde over vier weken, punten zijn losse lopen. Hoger is sneller" table={{ head: ["Datum", "Tempo", "Gemiddeld"], rows: [...pace].reverse().map((p) => [dateShort(p.date), clock(p.raw), clock(p.value)]) }}><Trend data={pace} unit="pace" color={color} reversed valueLabel="Gemiddeld" rawLabel="Deze loop" href="/activiteiten/" /></ChartCard>
        {hr.length > 1 && <ChartCard title="Hartslag" sub="Gemiddelde over vier weken, punten zijn losse lopen" table={{ head: ["Datum", "Bpm"], rows: [...hr].reverse().map((p) => [dateShort(p.date), Math.round(p.raw)]) }}><Trend data={hr} unit="bpm" color={color} valueLabel="Gemiddeld" rawLabel="Deze loop" href="/activiteiten/" /></ChartCard>}
        {bars("count", "Aantal keer")}</div></Section>
      {best.length > 0 && <Section title="Records" sub="Tempo is het gemiddelde over de hele loop"><Rows>{best.map((r) => <Link key={r.id} href={`/activiteiten/${r.activityId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span>{recordLabel(r.kind)}<span className="block text-sm text-fg-2">{dateRelative(r.date, today)}</span></span><span className="figure text-right">{recordValue(r.kind, r.value)}{r.previous !== null && <span className="block text-sm font-normal text-fg-2">was {recordValue(r.kind, r.previous)}</span>}</span></Link>)}</Rows></Section>}
      <Section title="Laatste lopen" action={<More href="/activiteiten?sport=run">Alles</More>}><Rows>{all.slice(0, 5).map((a) => <ActivityItem key={a.id} a={a} today={today} />)}</Rows></Section>
    </>
  );
}
