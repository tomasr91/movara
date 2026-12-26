import { Play, Settings, Target } from "lucide-react";
import Link from "next/link";
import { DemoButton } from "@/components/demo-button";
import { Mark } from "@/components/icons";
import { ToneIcon } from "@/components/insight";
import { QuickFoods } from "@/components/quick-foods";
import { StartButton } from "@/components/start-button";
import { Card, Empty, Lane, LinkButton, More } from "@/components/ui";
import { inWeek, totals } from "@/lib/domain/activity-stats";
import { isoWeek } from "@/lib/domain/dates";
import { quickFoods } from "@/lib/domain/quick-foods";
import { topTip } from "@/lib/domain/top-tip";
import { dateLong, duration, int } from "@/lib/format";
import { ensureInsights } from "@/server/coach";
import { getContext } from "@/server/context";
import { dayEntries, foodLibrary } from "@/server/nutrition";
import { coachData, latestInsights, nutritionDays } from "@/server/queries";

export default async function Home() {
  const ctx = await getContext(), { today, profileId } = ctx;
  await ensureInsights(ctx);
  const [d, days, foods, eaten, insights] = await Promise.all([coachData(ctx), nutritionDays(ctx), foodLibrary(profileId), dayEntries(profileId, today), latestInsights(profileId)]), acts = d.activities;
  const trainedToday = acts.some((a) => a.date === today && a.category === "strength");
  const proteinToday = days.find((x) => x.date === today)?.protein ?? 0, goal = ctx.protein.grams, week = totals(inWeek(acts, today));
  const quick = quickFoods(ctx.settings.quickFoods, foods, eaten), tip = topTip(insights, { weight: !!ctx.weight });
  const fresh = !acts.length && !ctx.weight && !days.length;
  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3"><Mark className="size-8 text-accent lg:hidden" /><div><h1 className="display text-xl leading-tight sm:text-2xl first-letter:uppercase">{dateLong(today)}</h1><p className="text-sm text-fg-2">Week {isoWeek(today).week}</p></div></div>
        <div className="flex lg:hidden"><Link href="/doelen" aria-label="Doelen" className="grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Target className="size-[22px]" strokeWidth={1.75} /></Link><Link href="/instellingen" aria-label="Instellingen" className="-mr-2 grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Settings className="size-[22px]" strokeWidth={1.75} /></Link></div>
      </header>

      {fresh && <div className="mb-6"><Empty title="Begin met je eerste gegevens" text="Leg een activiteit vast, start een training of bekijk eerst hoe Movara eruitziet met demo-gegevens." action={<div className="flex flex-wrap justify-center gap-2"><LinkButton href="/activiteiten/nieuw" variant="primary">Activiteit toevoegen</LinkButton>{!ctx.isDemo && <DemoButton />}</div>} /></div>}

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
            <h2 className="text-sm font-medium text-fg-2">Deze week</h2>
            <div className="mt-1 flex items-center justify-between gap-4">
              <Link href="/analyse/week" className="min-w-0"><span className="display block text-[1.375rem] leading-tight">{week.count ? `${week.count}× gesport` : "Nog niet gesport"}</span><span className="text-fg-2">{week.count ? duration(week.seconds) : "Bekijk je weekrapport"}</span></Link>
              {trainedToday ? <span className="shrink-0 text-fg-2">Vandaag getraind</span> : <StartButton><Play className="size-[18px]" />Start training</StartButton>}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
