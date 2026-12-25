import { notFound } from "next/navigation";
import { ActivityItem } from "@/components/activity-row";
import { ChartCard, SimpleBars, Trend, type Unit } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { Empty, LinkButton, More, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { averagePerWeek, inMonth, inYear, pace, series, totals } from "@/lib/domain/activity-stats";
import { buckets, parsePeriod, PERIOD_DESCRIPTION, yearStart } from "@/lib/domain/dates";
import { CATEGORIES, CATEGORY_LABEL, type ActivityRow, type Category } from "@/lib/domain/types";
import { dateShort, dec, duration, hours, km, paceText } from "@/lib/format";
import { getContext } from "@/server/context";
import { sportActivities } from "@/server/queries";

export async function generateMetadata({ params }: { params: Promise<{ categorie: string }> }) { return { title: CATEGORY_LABEL[(await params).categorie as Category] ?? "Sport" }; }
/** Detailpagina per sport: afstand en snelheid waar dat past, anders tijd en frequentie. */
export default async function SportPage({ params, searchParams }: { params: Promise<{ categorie: string }>; searchParams: Promise<{ periode?: string }> }) {
  const c = (await params).categorie as Category;
  if (!CATEGORIES.includes(c)) notFound();
  const ctx = await getContext(), { today } = ctx, all = (await sportActivities(ctx.profileId)).filter((a) => a.category === c), period = parsePeriod((await searchParams).periode), color = `var(--c-${c})`;
  const deep = c === "run" ? "/analyse/hardlopen" : c === "strength" ? "/analyse/kracht" : null;
  const head = <PageHeader title={CATEGORY_LABEL[c]} back={{ href: "/activiteiten/dashboard", label: "Sportdashboard" }} actions={deep ? <LinkButton href={deep}>Analyse</LinkButton> : undefined} />;
  if (!all.length) return <>{head}<Empty title="Nog niets vastgelegd" text={`Zodra je ${CATEGORY_LABEL[c].toLowerCase()} toevoegt, zie je hier je ontwikkeling.`} action={<LinkButton href="/activiteiten/nieuw" variant="primary">Toevoegen</LinkButton>} /></>;
  const bs = buckets(period, today, all.at(-1)!.date), rows = all.filter((a) => a.date >= bs[0].start), m = totals(inMonth(all, today)), y = totals(inYear(all, today)), dist = all.some((a) => a.distanceM), longest = all.reduce((b, a) => ((dist ? (a.distanceM ?? 0) > (b.distanceM ?? 0) : a.durationS > b.durationS) ? a : b));
  const bars = (metric: "count" | "hours" | "km", title: string) => { const s = series(rows, bs, metric).map((p) => ({ key: p.key, label: p.label, long: p.long, value: p.total })); return <ChartCard title={title} sub={PERIOD_DESCRIPTION[period]} table={{ head: ["Periode", title], rows: s.map((p) => [p.long, dec(p.value)]) }}><SimpleBars data={s} unit={metric as Unit} color={color} /></ChartCard>; };
  const speed = (rs: ActivityRow[]) => rs.filter((a) => a.distanceM && a.paceUnit).map((a) => ({ id: a.id, date: a.date, value: a.distanceM! / 1000 / (a.durationS / 3600) })).reverse(), sp = speed(rows), hr = rows.filter((a) => a.avgHr).map((a) => ({ id: a.id, date: a.date, value: a.avgHr! })).reverse(), p = pace(longest.durationS, longest.distanceM, longest.paceUnit);
  return (
    <>
      {head}
      <Stats><Stat label="Deze maand" value={m.count} note={hours(m.seconds)} /><Stat label="Dit jaar" value={y.count} note={dist ? km(y.meters) : hours(y.seconds)} /><Stat label="Gemiddeld per week" value={dec(averagePerWeek(inYear(all, today), yearStart(today), today))} note="dit jaar" /><Stat label={dist ? "Langste afstand" : "Langste sessie"} value={dist ? km(longest.distanceM ?? 0) : duration(longest.durationS)} note={`${dateShort(longest.date)}${p && longest.paceUnit ? `, ${paceText(p, longest.paceUnit)}` : ""}`} /></Stats>
      <Section title="Ontwikkeling"><PeriodFilter value={period} /><div className="grid gap-4 lg:grid-cols-2">
        {dist ? bars("km", "Afstand") : bars("hours", "Actieve tijd")}{bars("count", "Aantal keer")}
        {sp.length > 0 && <ChartCard title="Snelheid" sub="km/u per activiteit" table={{ head: ["Datum", "km/u"], rows: sp.map((x) => [dateShort(x.date), dec(x.value)]) }}><Trend data={sp} unit="score" color={color} valueLabel="km/u" href="/activiteiten/" /></ChartCard>}
        {hr.length > 1 && <ChartCard title="Gemiddelde hartslag" sub="per activiteit" table={{ head: ["Datum", "bpm"], rows: hr.map((x) => [dateShort(x.date), x.value]) }}><Trend data={hr} unit="bpm" color={color} valueLabel="Gemiddeld" href="/activiteiten/" /></ChartCard>}
      </div></Section>
      <Section title="Laatste keren" action={<More href={`/activiteiten?sport=${c}`}>Alles</More>}><Rows>{all.slice(0, 5).map((a) => <ActivityItem key={a.id} a={a} today={today} />)}</Rows></Section>
    </>
  );
}
