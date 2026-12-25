import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { ActivityItem } from "@/components/activity-row";
import { catVar, Dot } from "@/components/icons";
import { ActivityTabs } from "@/components/tabs";
import { LinkButton, PageHeader, Rows } from "@/components/ui";
import { inMonth, totals } from "@/lib/domain/activity-stats";
import { addDays, addMonths, daysInMonth, isDay, monthStart, weekStart } from "@/lib/domain/dates";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/domain/types";
import { cn } from "@/lib/cn";
import { dateLong, duration, km, monthLong } from "@/lib/format";
import { getContext } from "@/server/context";
import { sportActivities } from "@/server/queries";

export const metadata = { title: "Kalender" };
export default async function Calendar({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), q = await searchParams, day = isDay(q.dag) ? q.dag : ctx.today, month = monthStart(day), acts = await sportActivities(ctx.profileId), rows = inMonth(acts, day), t = totals(rows);
  const start = weekStart(month), end = addDays(weekStart(addDays(month, daysInMonth(month) - 1)), 6), days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const step = (n: number) => { const m = addMonths(month, n); return m === monthStart(ctx.today) ? "/activiteiten/kalender" : `/activiteiten/kalender?dag=${m}`; }, picked = rows.filter((r) => r.date === day), used = CATEGORIES.filter((c) => t.byCategory[c].count);
  return (
    <>
      <PageHeader title="Activiteiten" actions={<LinkButton href={`/activiteiten/nieuw?datum=${day}`}><Plus />Toevoegen</LinkButton>} />
      <ActivityTabs />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section aria-label="Maandkalender">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg first-letter:uppercase">{monthLong(month)}</h2><div className="flex gap-1"><LinkButton href={step(-1)} size="icon" variant="ghost" aria-label="Vorige maand" scroll={false}><ChevronLeft /></LinkButton><LinkButton href={step(1)} size="icon" variant="ghost" aria-label="Volgende maand" scroll={false} className={month >= monthStart(ctx.today) ? "invisible" : ""}><ChevronRight /></LinkButton></div></div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border bg-line">
            {["ma", "di", "wo", "do", "vr", "za", "zo"].map((d) => <div key={d} className="bg-card py-2 text-center text-2xs text-fg-3">{d}</div>)}
            {days.map((d) => { const a = rows.filter((r) => r.date === d), out = d < month || d >= addMonths(month, 1); return (
              <Link key={d} href={`/activiteiten/kalender?dag=${d}`} scroll={false} aria-label={`${dateLong(d)}, ${a.length} activiteiten`} aria-current={d === day ? "date" : undefined} className={cn("flex h-16 flex-col items-center gap-1.5 bg-card pt-1.5 hover:bg-raised sm:h-20", out && "text-fg-3 opacity-50", d > ctx.today && "pointer-events-none text-fg-3")}>
                <span className={cn("figure grid size-7 place-items-center rounded-full text-sm", d === day ? "bg-fg text-bg" : d === ctx.today && "text-accent-text")}>{Number(d.slice(8))}</span>
                <span className="flex max-w-10 flex-wrap justify-center gap-1">{a.slice(0, 4).map((x) => <span key={x.id} className="size-2.5 rounded-[3px]" style={{ background: catVar(x.category) }} />)}</span>
              </Link>); })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-2">{used.map((c) => <li key={c} className="inline-flex items-center gap-1.5"><Dot category={c} />{CATEGORY_LABEL[c]}</li>)}</ul>
          <p className="mt-3 text-fg-2">{t.count} sportmomenten op {t.days} dagen, {duration(t.seconds)}{t.meters ? `, ${km(t.meters)}` : ""}</p>
        </section>
        <section aria-live="polite"><h2 className="mb-3 text-lg first-letter:uppercase">{dateLong(day)}</h2>{picked.length ? <Rows>{picked.map((a) => <ActivityItem key={a.id} a={a} today={ctx.today} showDate={false} />)}</Rows> : <p className="text-fg-2">Geen sportmoment op deze dag.</p>}</section>
      </div>
    </>
  );
}
