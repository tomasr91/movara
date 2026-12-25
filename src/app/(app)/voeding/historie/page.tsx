import Link from "next/link";
import { ChartCard, SimpleBars } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { FoodTabs } from "@/components/tabs";
import { Empty, Lane, LinkButton, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { addDays, buckets, parsePeriod, weekStart } from "@/lib/domain/dates";
import { dateRelative, dec, int } from "@/lib/format";
import { getContext } from "@/server/context";
import { nutritionDays } from "@/server/queries";

export const metadata = { title: "Voedingshistorie" };
export default async function FoodHistory({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const ctx = await getContext(), { today } = ctx, days = await nutritionDays(ctx), period = parsePeriod((await searchParams).periode, "maand");
  if (!days.length) return <div className="mx-auto max-w-2xl"><PageHeader title="Historie" /><FoodTabs /><Empty title="Nog geen voeding vastgelegd" text="Na een paar dagen zie je hier je gemiddelde en hoe vaak je het doel haalt." action={<LinkButton href="/voeding?toevoegen=1" variant="primary">Eiwit toevoegen</LinkButton>} /></div>;
  const mean = (xs: typeof days, k: "protein" | "kcal" = "protein") => (xs.length ? xs.reduce((n, x) => n + (x[k] ?? 0), 0) / xs.length : null), full = days.filter((d) => d.date < today), wk = days.filter((d) => d.date >= weekStart(today)), last28 = full.filter((d) => d.date > addDays(today, -29)), hit = last28.filter((d) => d.protein >= d.goal).length;
  const bs = buckets(period, today, days[0].date), daily = period === "week", s = bs.map((b) => ({ key: b.key, label: b.label, long: b.long, value: Math.round(mean(days.filter((d) => d.date >= b.start && d.date <= b.end)) ?? 0) })), kc = ctx.settings.trackCalories ? bs.map((b) => ({ key: b.key, label: b.label, long: b.long, value: Math.round(mean(days.filter((d) => d.kcal && d.date >= b.start && d.date <= b.end), "kcal") ?? 0) })) : null, note = daily ? "Per dag" : "Gemiddelde van geregistreerde dagen";
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Historie" /><FoodTabs />
      <Stats><Stat label="Deze week" value={int(mean(wk) ?? 0)} unit="g per dag" note={`${wk.length} dagen vastgelegd`} /><Stat label="Laatste 4 weken" value={int(mean(last28) ?? 0)} unit="g per dag" note={`${last28.length} van 28 dagen`} /><Stat label="Doel gehaald" value={hit} unit={`van ${last28.length}`} note="laatste 4 weken" />{ctx.settings.trackCalories && <Stat label="Energie" value={int(mean(last28.filter((d) => d.kcal), "kcal") ?? 0)} unit="kcal" note="gemiddeld per dag" />}</Stats>
      <Section title="Verloop"><PeriodFilter value={period} /><div className="space-y-4"><ChartCard title="Eiwit" sub={note} table={{ head: ["Periode", "Gram"], rows: s.map((x) => [x.long, dec(x.value)]) }}><SimpleBars data={s} unit="g" target={{ value: ctx.protein.grams, label: "Doel" }} /></ChartCard>{kc && <ChartCard title="Energie" sub={note} table={{ head: ["Periode", "Kcal"], rows: kc.map((x) => [x.long, int(x.value)]) }}><SimpleBars data={kc} unit="kcal" color="var(--c-ride)" target={ctx.settings.calorieGoal ? { value: ctx.settings.calorieGoal, label: "Doel" } : undefined} /></ChartCard>}</div></Section>
      <Section title="Dagen"><Rows>{[...days].reverse().slice(0, 31).map((d) => <Link key={d.date} href={`/voeding?dag=${d.date}`} className="grid grid-cols-[5.5rem_1fr_6rem] items-center gap-4 px-4 py-3 hover:bg-raised"><span>{dateRelative(d.date, today)}</span><Lane value={d.protein} target={d.goal} label={`Eiwit ${d.date}`} className="h-2" /><span className="figure text-right text-sm">{int(d.protein)}<span className="font-normal text-fg-2"> / {d.goal} g</span></span></Link>)}</Rows></Section>
    </div>
  );
}
