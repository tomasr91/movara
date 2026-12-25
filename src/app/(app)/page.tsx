import { Play, Settings, Target } from "lucide-react";
import Link from "next/link";
import { DemoButton } from "@/components/demo-button";
import { Mark } from "@/components/icons";
import { ToneIcon } from "@/components/insight";
import { QuickFoods } from "@/components/quick-foods";
import { StartButton } from "@/components/start-button";
import { Card, Empty, Lane, LinkButton, More } from "@/components/ui";
import { inWeek, totals } from "@/lib/domain/activity-stats";
import { addDays, isoWeek, isoWeekday } from "@/lib/domain/dates";
import { quickFoods } from "@/lib/domain/quick-foods";
import { topTip } from "@/lib/domain/top-tip";
import { dateLong, duration, int } from "@/lib/format";
import { ensureInsights } from "@/server/coach";
import { getContext } from "@/server/context";
import { dayEntries, foodLibrary } from "@/server/nutrition";
import { coachData, latestInsights, nutritionDays, plans } from "@/server/queries";

export default async function Home() {
  const ctx = await getContext(), { today, profileId } = ctx;
  await ensureInsights(ctx);
  const [d, ps, days, foods, eaten, insights] = await Promise.all([coachData(ctx), plans(profileId), nutritionDays(ctx), foodLibrary(profileId), dayEntries(profileId, today), latestInsights(profileId)]), acts = d.activities;
  const trainedToday = acts.some((a) => a.date === today && a.category === "strength"), next = trainedToday ? null : ps.find((p) => p.weekdays.includes(isoWeekday(today)));
  const proteinToday = days.find((x) => x.date === today)?.protein ?? 0, goal = ctx.protein.grams, week = totals(inWeek(acts, today));
  const quick = quickFoods(ctx.settings.quickFoods, foods, eaten), tip = topTip(insights, { plan: ps.length > 0, weight: !!ctx.weight });
  const fresh = !acts.length && !ctx.weight && !days.length;
  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3"><Mark className="size-8 text-accent lg:hidden" /><div><h1 className="display text-xl leading-tight sm:text-2xl first-letter:uppercase">{dateLong(today)}</h1><p className="text-sm text-fg-2">Week {isoWeek(today).week}</p></div></div>
        <div className="flex lg:hidden"><Link href="/doelen" aria-label="Doelen" className="grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Target className="size-[22px]" strokeWidth={1.75} /></Link><Link href="/instellingen" aria-label="Instellingen" className="-mr-2 grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Settings className="size-[22px]" strokeWidth={1.75} /></Link></div>
      </header>

      {fresh && <div className="mb-6"><Empty title="Begin met je eerste gegevens" text="Leg een activiteit vast, stel een trainingsschema samen of bekijk eerst hoe Movara eruitziet met demo-gegevens." action={<div className="flex flex-wrap justify-center gap-2"><LinkButton href="/training/schema/nieuw" variant="primary">Schema maken</LinkButton><LinkButton href="/activiteiten/nieuw">Activiteit toevoegen</LinkButton>{!ctx.isDemo && <DemoButton />}</div>} /></div>}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card>
          <div className="mb-2 flex items-baseline justify-between"><h2><Link href="/voeding" className="font-semibold">Eiwit vandaag</Link></h2><span className="figure"><span className="text-xl">{int(proteinToday)}</span><span className="text-fg-2"> van {goal} g</span></span></div>
          <Lane label="Eiwit vandaag" value={proteinToday} target={goal} className="mb-4" />
          <QuickFoods items={quick} foods={foods} date={today} />
        </Card>

        <div className="grid gap-4">
          <Card>
            <div className="flex items-center justify-between"><h2 className="text-sm font-medium text-fg-2">Beste tip van de coach</h2><More href="/coach">Alles</More></div>
            <Link href={tip.href} className="mt-1 flex gap-3"><ToneIcon tone={tip.tone} /><span><span className="block text-lg font-semibold leading-snug">{tip.title}</span><span className="mt-1 block text-fg-2">{tip.why}</span><span className="mt-2 block font-medium">{tip.step}</span></span></Link>
          </Card>
          <Card>
            <h2 className="text-sm font-medium text-fg-2">Training vandaag</h2>
            <div className="mt-1 flex items-center justify-between gap-4">
              {next ? <><div className="min-w-0"><p className="display text-[1.625rem] leading-tight">{next.name}</p><p className="text-fg-2">{next.exercises.length} oefeningen, {next.exercises.reduce((n, e) => n + e.sets, 0)} sets</p></div><StartButton planId={next.id}><Play className="size-[18px]" />Start</StartButton></>
                : <div className="min-w-0"><p className="display text-[1.375rem] leading-tight">{trainedToday ? "Training gedaan" : ps.length ? "Geen training gepland" : "Nog geen schema"}</p><p className="text-fg-2">{trainedToday ? "Herstel hoort er ook bij." : ps.length ? nextPlanned(ps, today) : <Link href="/training/schema/nieuw" className="underline underline-offset-4">Maak je eerste trainingsschema</Link>}</p></div>}
            </div>
            <Link href="/analyse/week" className="-mb-2 mt-3 flex min-h-12 items-center justify-between gap-4 border-t pt-2"><span className="text-fg-2">Deze week</span><span className="figure text-right">{week.count ? `${week.count}× gesport, ${duration(week.seconds)}` : "Nog niet gesport"}</span></Link>
          </Card>
        </div>
      </div>
    </>
  );
}
function nextPlanned(ps: { name: string; weekdays: number[] }[], today: string) {
  for (let i = 1; i <= 7; i++) { const p = ps.find((x) => x.weekdays.includes(isoWeekday(addDays(today, i)))); if (p) return `${p.name} staat ${i === 1 ? "morgen" : `${dateLong(addDays(today, i)).split(" ")[0]}`} op het programma.`; }
  return "Zet een schema op vaste dagen om het hier te zien.";
}
