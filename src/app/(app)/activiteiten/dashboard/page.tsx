import Link from "next/link";
import { ChartCard, ShareList, SportBars, type TableData, type Unit } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { Heatmap } from "@/components/heatmap";
import { SportIcon } from "@/components/icons";
import { ActivityTabs } from "@/components/tabs";
import { Card, Empty, LinkButton, More, PageHeader, Section, Stat, Stats } from "@/components/ui";
import { averagePerWeek, compareMonths, frequency, inMonth, inWeek, inYear, series, totals, type SeriesPoint } from "@/lib/domain/activity-stats";
import { addDays, buckets, findBucket, parsePeriod, PERIOD_DESCRIPTION, yearStart } from "@/lib/domain/dates";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/domain/types";
import { dec, hours, int, km, monthLong, signed } from "@/lib/format";
import { toDrill } from "@/lib/labels";
import { getContext } from "@/server/context";
import { sportActivities } from "@/server/queries";

export const metadata = { title: "Sportdashboard" };
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const ctx = await getContext(), { today } = ctx, acts = await sportActivities(ctx.profileId), period = parsePeriod((await searchParams).periode);
  const head = <><PageHeader title="Sportdashboard" /><ActivityTabs /></>;
  if (!acts.length) return <>{head}<Empty title="Nog geen sportmomenten" text="Je cijfers en grafieken verschijnen zodra de eerste activiteit staat." action={<LinkButton href="/activiteiten/nieuw" variant="primary">Activiteit toevoegen</LinkButton>} /></>;
  const bs = buckets(period, today, acts.at(-1)!.date), rows = acts.filter((a) => a.date >= bs[0].start && a.date <= bs.at(-1)!.end), t = totals(rows), drill = rows.map((a) => ({ ...toDrill(a), bucket: findBucket(bs, a.date)!.key }));
  const w = totals(inWeek(acts, today)), m = totals(inMonth(acts, today)), y = totals(inYear(acts, today)), from = yearStart(today), avg = averagePerWeek(inYear(acts, today), from, today);
  const types = [...rows.reduce((map, a) => map.set(a.typeId, [...(map.get(a.typeId) ?? []), a]), new Map<string, typeof rows>())].map(([id, r]) => ({ id, name: r[0].typeName, category: r[0].category, count: r.length, rows: r.map(toDrill) })).sort((a, b) => b.count - a.count);
  const table = (s: SeriesPoint[], u: string): TableData => { const c = CATEGORIES.filter((k) => s.some((p) => p[k])); return { head: ["Periode", ...c.map((k) => CATEGORY_LABEL[k]), `Totaal${u}`], rows: s.map((p) => [p.long, ...c.map((k) => dec(p[k])), dec(p.total)]) }; };
  const chart = (metric: "count" | "hours" | "km", title: string, u: string) => { const s = series(rows, bs, metric); return <ChartCard title={title} sub={PERIOD_DESCRIPTION[period]} table={table(s, u)}><SportBars data={s} unit={metric as Unit} drill={metric === "km" ? drill.filter((d) => d.distanceM) : drill} today={today} /></ChartCard>; };
  const cmp = compareMonths(acts, today), names = { count: "Sportmomenten", hours: "Actieve uren", km: "Afstand" }, show = { count: (n: number) => dec(n), hours: (n: number) => `${dec(n)} u`, km: (n: number) => `${dec(n)} km` };
  return (
    <>
      {head}
      <Stats>
        <Stat label="Deze week" value={w.count} note={`${hours(w.seconds)} actief`} /><Stat label="Deze maand" value={m.count} note={`${hours(m.seconds)}, ${m.days} actieve dagen`} />
        <Stat label="Dit jaar" value={y.count} note={`${hours(y.seconds)}, ${y.days} actieve dagen`} /><Stat label="Gemiddeld per week" value={dec(avg)} note="dit jaar" />
      </Stats>
      <Section title="Afstand per sport" sub="Dit jaar"><Card><ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {CATEGORIES.filter((c) => y.byCategory[c].meters > 0).map((c) => <li key={c}><Link href={`/activiteiten/sport/${c}`} className="flex items-center justify-between gap-3 hover:underline"><span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: `var(--c-${c})` }} />{CATEGORY_LABEL[c]}</span><span className="figure">{km(y.byCategory[c].meters)}</span></Link></li>)}
        <li className="flex items-center justify-between border-t pt-3 font-medium sm:col-span-2"><span>Totaal</span><span className="figure">{km(y.meters)}</span></li></ul></Card></Section>

      <Section title="Verloop" sub="Tik op een staaf om de activiteiten te openen">
        <PeriodFilter value={period} />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="lg:col-span-2">{chart("count", "Sportmomenten", "")}</div>
          {chart("hours", "Actieve tijd per sport", " (u)")}{chart("km", "Afstand per sport", " (km)")}
          <ChartCard title="Sportverdeling" sub={`${t.count} sportmomenten, ${PERIOD_DESCRIPTION[period].split(",")[0]}`}><ShareList items={types} today={today} /></ChartCard>
          <ChartCard title="Frequentie per sport" sub="Aantal keer"><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-fg-2"><th className="py-2 text-left font-medium">Sport</th>{["Week", "Maand", "Jaar"].map((h) => <th key={h} className="py-2 pl-3 text-right font-medium">{h}</th>)}</tr></thead><tbody>{frequency(acts, today).map((f) => <tr key={f.typeId} className="border-b last:border-0"><td className="py-1.5"><Link href={`/activiteiten?sport=${f.typeId}`} className="flex items-center gap-2 hover:underline"><SportIcon icon={f.icon} category={f.category} className="size-7 rounded-md [&_svg]:size-4" />{f.name}</Link></td><td className="figure pl-3 text-right">{f.week}</td><td className="figure pl-3 text-right">{f.month}</td><td className="figure pl-3 text-right">{f.year}</td></tr>)}</tbody></table></div></ChartCard>
        </div>
      </Section>

      <Section title="Activiteitenkalender" sub="Actieve tijd per dag, afgelopen jaar" action={<More href="/activiteiten/kalender">Maand</More>}><Card><Heatmap today={today} days={[...acts.filter((a) => a.date > addDays(today, -371)).reduce((map, a) => { const d = map.get(a.date) ?? { n: 0, s: 0 }; d.n++; d.s += a.durationS; return map.set(a.date, d); }, new Map<string, { n: number; s: number }>())].map(([date, d]) => ({ date, ...d }))} /></Card></Section>

      <Section title="Maandvergelijking" sub={`${monthLong(today).replace(/^./, (c) => c.toUpperCase())} tot en met dag ${Number(today.slice(8))}, andere maanden tot dezelfde dag`}><Card className="overflow-x-auto p-0 sm:p-0"><table className="w-full min-w-[34rem]"><thead><tr className="border-b text-sm text-fg-2"><th className="px-4 py-3 text-left font-medium" /><th className="px-3 py-3 text-right font-medium">Nu</th><th className="px-3 py-3 text-right font-medium">Vorige maand</th><th className="px-3 py-3 text-right font-medium">Gem. 3 maanden</th><th className="px-4 py-3 text-right font-medium">Vorig jaar</th></tr></thead><tbody>
        {cmp.map((c) => <tr key={c.metric} className="border-b last:border-0"><th scope="row" className="px-4 py-3 text-left font-medium">{names[c.metric]}</th><td className="figure whitespace-nowrap px-3 text-right text-lg">{show[c.metric](c.current)}</td>{[c.previous, c.average3, c.lastYear].map((v, i) => <td key={i} className="figure whitespace-nowrap px-3 py-2 text-right last:pr-4">{v === null ? <span className="font-normal text-fg-3">Geen data</span> : <>{show[c.metric](v)}<span className="block text-2xs font-normal text-fg-2">{v ? `${signed(((c.current - v) / v) * 100, 0)}%` : ""}</span></>}</td>)}</tr>)}
      </tbody></table></Card></Section>
      <p className="mt-6 text-sm text-fg-3">In totaal {int(acts.length)} sportmomenten geregistreerd. Sporten worden naast elkaar getoond en niet opgeteld tot één score.</p>
    </>
  );
}
