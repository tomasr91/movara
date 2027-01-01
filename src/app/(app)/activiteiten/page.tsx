import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { ActivityItem, GymItem } from "@/components/activity-row";
import { ChartCard, MixBars } from "@/components/charts";
import { DuplicateReview } from "@/components/duplicate-review";
import { Heatmap } from "@/components/heatmap";
import { Empty, LinkButton, PageHeader, Rows } from "@/components/ui";
import { averagePerWeek, dayItems, HEAT_WEEKS, heatmap, moments, monthTrend } from "@/lib/domain/activity-stats";
import { addDays, isDay } from "@/lib/domain/dates";
import { trainingReport } from "@/lib/domain/report";
import { dateLong, dec, monthLong, monthShort } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData, listedActivities } from "@/server/queries";

export const metadata = { title: "Activiteiten" };
export default async function Activities({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), { today } = ctx, q = await searchParams, day = isDay(q.dag) && q.dag <= today ? q.dag : today;
  const all = await listedActivities(ctx.profileId), dups = all.filter((a) => a.duplicateOf), own = all.filter((a) => !a.duplicateOf), picked = own.filter((r) => r.date === day);
  const heat = heatmap(own, today, day), latest = heat.to === today, href = (d: string) => (d >= today ? "/activiteiten" : `/activiteiten?dag=${d}`);
  // Hoort er een verslag bij, dan opent elke regel dat. Aanpassen kan daar onderaan.
  const parts = (picked.length > 0 && trainingReport(await coachData(ctx), day)?.parts) || [], report = `/verslag?dag=${day}`;
  const sport = own.filter((a) => a.countsAsSport), trend = monthTrend(sport, today, 6), often = averagePerWeek(moments(sport), addDays(today, -27), today), val = (n: number | null | undefined) => (n == null ? "–" : dec(n));
  const work = heat.perMonth.some((m) => m.commute);
  return (
    <>
      <PageHeader title="Activiteiten" actions={<LinkButton href={`/activiteiten/nieuw?datum=${day}`} size="icon" variant="ghost" aria-label="Activiteit toevoegen"><Plus /></LinkButton>} />
      {dups.length > 0 && <DuplicateReview items={dups.map((d) => ({ dup: d, original: own.find((o) => o.id === d.duplicateOf) ?? null }))} today={today} />}
      {!own.length && <div className="mb-6"><Empty title="Nog geen activiteiten" text="Voeg een activiteit met de hand toe, importeer een GPX- of TCX-bestand of koppel een bron." action={<><LinkButton href="/activiteiten/nieuw" variant="primary">Toevoegen</LinkButton><LinkButton href="/instellingen/integraties">Bron koppelen</LinkButton></>} /></div>}
      <div className="grid gap-4 lg:gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <ChartCard tight action={<><LinkButton href={href(addDays(heat.from, -1))} size="icon-sm" className="size-10 text-fg-3" variant="ghost" aria-label="Half jaar eerder" scroll={false}><ChevronLeft /></LinkButton>{!latest && <LinkButton href={href(addDays(heat.to, HEAT_WEEKS * 7))} size="icon-sm" className="size-10 text-fg-3" variant="ghost" aria-label="Half jaar later" scroll={false}><ChevronRight /></LinkButton>}</>} title={latest ? "Afgelopen half jaar" : `${monthLong(heat.from)} tot en met ${monthLong(heat.to)}`} table={{ head: ["", "Gym", "Gym/cardio", "Cardio", ...(work ? ["Naar werk"] : [])], rows: heat.perMonth.map((m) => [monthShort(m.month), `${m.gym}×`, `${m.gymCardio}×`, `${m.cardio}×`, ...(work ? [`${m.commute}×`] : [])]) }}>
          <Heatmap weeks={heat.weeks} months={heat.months} day={day} today={today} />
        </ChartCard>
        <section aria-live="polite">
          <div className="mb-1 flex items-center justify-between"><h2 className="text-lg first-letter:uppercase">{dateLong(day)}</h2><div className="flex gap-1"><LinkButton href={href(addDays(day, -1))} size="icon" variant="ghost" aria-label="Vorige dag" scroll={false}><ChevronLeft /></LinkButton><LinkButton href={href(addDays(day, 1))} size="icon" variant="ghost" aria-label="Volgende dag" scroll={false} className={day >= today ? "invisible" : ""}><ChevronRight /></LinkButton></div></div>
          {picked.length ? <Rows>{dayItems(picked).map((x) => {
            if (x.kind === "gym") return <GymItem key={x.rows[0].id} item={x} href={parts.length ? report : `/activiteiten/${x.rows[0].id}`} />;
            const a = picked.find((r) => r.id === x.row.id)!;
            return <ActivityItem key={a.id} a={a} today={today} showDate={false} badge={a.countsAsSport || a.loose ? undefined : "Dagelijks"} href={a.countsAsSport && a.category !== "strength" && parts.includes("cardio") ? report : undefined} />;
          })}</Rows> : <p className="text-fg-2">Geen activiteit op deze dag.</p>}
        </section>
      </div>
      {own.length > 0 && <section className="mt-4 lg:mt-8">
        <ChartCard tight title="Keer per week" value={<span data-testid="gemiddeld">{val(often)}<span className="font-sans text-sm font-normal text-fg-2"> keer, gemiddeld over 4 weken</span></span>} sub="Balken: gemiddeld per week, per maand" table={{ head: ["", "Gym", "Gym/cardio", "Cardio", "Totaal"], rows: [...trend].reverse().map((t) => [monthShort(t.month), val(t.value?.gym), val(t.value?.gymCardio), val(t.value?.cardio), val(t.value?.total)]) }}>
          <MixBars height={130} legend={!latest} data={trend.map((t) => ({ label: monthShort(t.month), long: monthLong(t.month), ...(t.value ?? { total: 0, gym: 0, gymCardio: 0, cardio: 0 }) }))} />
        </ChartCard>
      </section>}
    </>
  );
}
