import { ChevronLeft, ChevronRight, Settings, Target } from "lucide-react";
import Link from "next/link";
import { DemoButton } from "@/components/demo-button";
import { FoodDay } from "@/components/food-day";
import { Mark } from "@/components/icons";
import { MuscleWeek } from "@/components/muscle-week";
import { ProteinGoal } from "@/components/protein-goal";
import { Card, Empty, KeyValues, Lane, LinkButton, More } from "@/components/ui";
import { inLastDays, moments, totals } from "@/lib/domain/activity-stats";
import { addDays, isDay, isoWeek } from "@/lib/domain/dates";
import { muscleAttention, WEEK_DAYS } from "@/lib/domain/muscle-attention";
import { quickFoods } from "@/lib/domain/quick-foods";
import { dateLong, dateRelative, dec, duration, int } from "@/lib/format";
import { getContext } from "@/server/context";
import { dayEntries, foodLibrary, mealList } from "@/server/nutrition";
import { coachData, nutritionDays } from "@/server/queries";

export default async function Home({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), { today, profileId } = ctx, q = await searchParams, date = isDay(q.dag) && q.dag <= today ? q.dag : today, href = (d: string) => (d === today ? "/" : `/?dag=${d}`);
  const [d, days, foods, meals, entries] = await Promise.all([coachData(ctx), nutritionDays(ctx), foodLibrary(profileId, ctx.settings.quickFoods), mealList(profileId), dayEntries(profileId, date)]), acts = d.activities;
  const goal = days.find((x) => x.date === date)?.goal ?? ctx.protein.grams, sum = (k: "protein" | "kcal" | "carbs" | "fat") => entries.reduce((n, e) => n + (e[k] ?? 0), 0), protein = sum("protein");
  const cals = ctx.settings.trackCalories, cg = ctx.settings.calorieGoal, last7 = inLastDays(acts, today, WEEK_DAYS), week = { count: moments(last7).length, seconds: totals(last7).seconds }, fresh = !acts.length && !ctx.weight && !days.length;
  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3"><Mark className="size-8 text-accent lg:hidden" /><div><h1 className="display text-xl leading-tight sm:text-2xl first-letter:uppercase">{dateLong(today)}</h1><p className="text-sm text-fg-2">Week {isoWeek(today).week}</p></div></div>
        <div className="flex lg:hidden"><Link href="/doelen" aria-label="Doelen" className="grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Target className="size-[22px]" strokeWidth={1.75} /></Link><Link href="/instellingen" aria-label="Instellingen" className="-mr-2 grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Settings className="size-[22px]" strokeWidth={1.75} /></Link></div>
      </header>

      {fresh && <div className="mb-6"><Empty title="Begin met je eerste gegevens" text="Leg een activiteit vast of bekijk eerst hoe Movara eruitziet met demo-gegevens." action={<div className="flex flex-wrap justify-center gap-2"><LinkButton href="/activiteiten/nieuw" variant="primary">Activiteit toevoegen</LinkButton>{!ctx.isDemo && <DemoButton />}</div>} /></div>}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <FoodDay date={date} entries={entries} foods={foods} meals={meals} quick={quickFoods(ctx.settings.quickFoods, foods)} kcal={cals}>
          <div className="-mx-2 -mt-2 mb-2 flex items-center justify-between">
            <LinkButton href={href(addDays(date, -1))} variant="ghost" size="icon" aria-label="Vorige dag" scroll={false}><ChevronLeft /></LinkButton>
            <h2 className="font-semibold first-letter:uppercase">{date >= addDays(today, -1) ? dateRelative(date, today) : dateLong(date)}</h2>
            <LinkButton href={href(addDays(date, 1))} variant="ghost" size="icon" aria-label="Volgende dag" className={date >= today ? "invisible" : ""} scroll={false}><ChevronRight /></LinkButton>
          </div>
          <div className="mb-3 flex items-end justify-between"><div><span className="figure text-[2.5rem] leading-none" data-testid="eiwit">{int(protein)}</span><ProteinGoal shown={goal} weight={ctx.weight?.kg ?? null} goal={ctx.goal} perKg={ctx.settings.proteinPerKg} manual={ctx.protein.basis === "manual" ? ctx.protein.grams : null} /></div><p className="text-sm text-fg-2">{protein >= goal ? "Doel gehaald" : `Nog ${int(goal - protein)} g`}</p></div>
          <Lane label="Eiwit" value={protein} target={goal} className="mb-4" />
          {cals && <div className="mb-4 border-t pt-3"><KeyValues rows={[{ label: "Energie", value: `${int(sum("kcal"))}${cg ? ` van ${int(cg)}` : ""} kcal` }, { label: "Koolhydraten", value: `${dec(sum("carbs"), 0)} g` }, { label: "Vet", value: `${dec(sum("fat"), 0)} g` }]} />{entries.some((e) => e.kcal === null) && <p className="mt-2 text-2xs text-fg-3">Niet van alle producten zijn deze waarden bekend.</p>}</div>}
        </FoodDay>
        <Card>
          <div className="mb-3 flex items-start justify-between"><div><h2 className="font-semibold">Afgelopen 7 dagen</h2><p className="text-sm text-fg-2">{week.count ? `${week.count}× gesport, ${duration(week.seconds)}` : "Nog niet gesport"}</p></div><More href="/analyse">Meer</More></div>
          <MuscleWeek {...muscleAttention(acts, d.lifts, today, WEEK_DAYS)} />
        </Card>
      </div>
    </>
  );
}
