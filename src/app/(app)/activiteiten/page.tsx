import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { ActivityItem } from "@/components/activity-row";
import { ChartCard, MixBars, MixLegend } from "@/components/charts";
import { DuplicateReview } from "@/components/duplicate-review";
import { mixVar } from "@/components/icons";
import { Empty, LinkButton, PageHeader, Rows, Stat, Stats } from "@/components/ui";
import { cn } from "@/lib/cn";
import { inMonth, monthTrend } from "@/lib/domain/activity-stats";
import { addDays, addMonths, daysInMonth, isDay, monthStart, weekStart } from "@/lib/domain/dates";
import { dateLong, dec, monthLong, monthShort } from "@/lib/format";
import { getContext } from "@/server/context";
import { listedActivities } from "@/server/queries";

export const metadata = { title: "Activiteiten" };
export default async function Activities({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), { today } = ctx, q = await searchParams, day = isDay(q.dag) ? q.dag : today, month = monthStart(day);
  const all = await listedActivities(ctx.profileId), dups = all.filter((a) => a.duplicateOf), own = all.filter((a) => !a.duplicateOf), rows = inMonth(own, day) as typeof own, picked = rows.filter((r) => r.date === day);
  const start = weekStart(month), end = addDays(weekStart(addDays(month, daysInMonth(month) - 1)), 6), days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const step = (n: number) => { const m = addMonths(month, n); return m === monthStart(today) ? "/activiteiten" : `/activiteiten?dag=${m}`; };
  const trend = monthTrend(own.filter((a) => a.countsAsSport), today, 6), [previous, current] = trend.slice(-2), val = (n: number | undefined) => (n === undefined ? "–" : dec(n));
  return (
    <>
      <PageHeader title="Activiteiten" actions={<LinkButton href={`/activiteiten/nieuw?datum=${day}`} size="icon" variant="ghost" aria-label="Activiteit toevoegen"><Plus /></LinkButton>} />
      {dups.length > 0 && <DuplicateReview items={dups.map((d) => ({ dup: d, original: own.find((o) => o.id === d.duplicateOf) ?? null }))} today={today} />}
      {!own.length && <div className="mb-6"><Empty title="Nog geen activiteiten" text="Voeg een activiteit met de hand toe, importeer een GPX- of TCX-bestand of koppel een bron." action={<><LinkButton href="/activiteiten/nieuw" variant="primary">Toevoegen</LinkButton><LinkButton href="/instellingen/integraties">Bron koppelen</LinkButton></>} /></div>}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section aria-label="Maandkalender">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg first-letter:uppercase">{monthLong(month)}</h2><div className="flex gap-1"><LinkButton href={step(-1)} size="icon" variant="ghost" aria-label="Vorige maand" scroll={false}><ChevronLeft /></LinkButton><LinkButton href={step(1)} size="icon" variant="ghost" aria-label="Volgende maand" scroll={false} className={month >= monthStart(today) ? "invisible" : ""}><ChevronRight /></LinkButton></div></div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border bg-line">
            {["ma", "di", "wo", "do", "vr", "za", "zo"].map((d) => <div key={d} className="bg-card py-2 text-center text-2xs text-fg-3">{d}</div>)}
            {days.map((d) => { const a = rows.filter((r) => r.date === d), out = d < month || d >= addMonths(month, 1); return (
              <Link key={d} href={`/activiteiten?dag=${d}`} scroll={false} aria-label={`${dateLong(d)}, ${a.length} ${a.length === 1 ? "activiteit" : "activiteiten"}`} aria-current={d === day ? "date" : undefined} className={cn("flex h-14 flex-col items-center gap-1 bg-card pt-1.5 hover:bg-raised sm:h-20", out && "text-fg-3 opacity-50", d > today && "pointer-events-none text-fg-3")}>
                <span className={cn("figure grid size-7 place-items-center rounded-full text-sm", d === day ? "bg-fg text-bg" : d === today && "text-accent-text")}>{Number(d.slice(8))}</span>
                <span className="flex max-w-10 flex-wrap justify-center gap-1">{a.slice(0, 3).map((x) => <span key={x.id} className="size-2 rounded-[3px]" style={{ background: x.countsAsSport ? mixVar(x.category === "strength" ? "strength" : "cardio") : "var(--line-strong)" }} />)}</span>
              </Link>); })}
          </div>
          <MixLegend daily={rows.some((r) => !r.countsAsSport)} />
        </section>
        <section aria-live="polite"><h2 className="mb-3 text-lg first-letter:uppercase">{dateLong(day)}</h2>{picked.length ? <Rows>{picked.map((a) => <ActivityItem key={a.id} a={a} today={today} showDate={false} badge={a.countsAsSport ? undefined : "Dagelijks"} />)}</Rows> : <p className="text-fg-2">Geen activiteit op deze dag.</p>}</section>
      </div>
      {own.length > 0 && <section className="mt-8">
        <h2 className="mb-3 text-lg">Gemiddeld per week</h2>
        <Stats><Stat label="Deze maand" value={val(current.value?.total)} unit="keer" note="tot en met vandaag" /><Stat label="Vorige maand" value={val(previous.value?.total)} unit="keer" note={previous.value ? monthLong(previous.month) : "nog geen gegevens"} /></Stats>
        <ChartCard className="mt-4" title="Trend" sub="Sportmomenten per week, laatste 6 maanden" table={{ head: ["Maand", "Cardio", "Kracht", "Totaal"], rows: [...trend].reverse().map((t) => [monthLong(t.month), val(t.value?.cardio), val(t.value?.strength), val(t.value?.total)]) }}>
          <MixBars data={trend.map((t) => ({ label: monthShort(t.month), long: monthLong(t.month), cardio: t.value?.cardio ?? 0, strength: t.value?.strength ?? 0, total: t.value?.total ?? 0 }))} />
        </ChartCard>
      </section>}
    </>
  );
}
