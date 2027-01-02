import app from "$app/app.config";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Dumbbell, Settings } from "lucide-react";
import Link from "~/link";
import { WeightGoal } from "@/components/analysis";
import { CoachBar } from "@/components/coach-bar";
import { DemoButton } from "@/components/demo-button";
import { FoodDay } from "@/components/food-day";
import { Mark, Runner } from "@/components/icons";
import { MuscleWeek } from "@/components/muscle-week";
import { ProteinBar } from "@/components/protein-bar";
import { Card, Empty, KeyValues, LinkButton, More } from "@/components/ui";
import { Updated } from "@/components/updated";
import { WeekGoal } from "@/components/week-goal";
import { bodyGoals } from "@/lib/domain/body";
import { addDays, isDay, isoWeek } from "@/lib/domain/dates";
import { dayProtein } from "@/lib/domain/food-plan";
import { allGreen, muscleAttention, WEEK_DAYS } from "@/lib/domain/muscle-attention";
import { analyse } from "@/lib/domain/insights";
import { holdOff, nextUp } from "@/lib/domain/next-up";
import { quickFoods } from "@/lib/domain/quick-foods";
import { lastWeek } from "@/lib/domain/week-goal";
import { dateDay, dateLong, dateRelative, dec, int } from "@/lib/format";
import { shownNotes } from "@/server/coach-shown";
import { getContext } from "@/server/context";
import { dayEntries, foodLibrary, mealList } from "@/server/nutrition";
import { coachData, goals, nutritionDays, weightPoints } from "@/server/queries";

export default async function Home({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), { today, profileId } = ctx, q = await searchParams, date = isDay(q.dag) && q.dag <= today ? q.dag : today, href = (d: string) => (d === today ? "/" : `/?dag=${d}`);
  const [d, days, foods, meals, entries] = await Promise.all([coachData(ctx), nutritionDays(ctx), foodLibrary(profileId, ctx.settings.quickFoods), mealList(profileId), dayEntries(profileId, date)]), acts = d.activities;
  const day = days.find((x) => x.date === date), goal = day?.goal ?? ctx.protein.grams, top = day?.top ?? ctx.protein.top, sum = (k: "kcal" | "carbs" | "fat") => entries.reduce((n, e) => n + (e[k] ?? 0), 0), protein = dayProtein(entries);
  const cals = ctx.settings.trackCalories, cg = ctx.settings.calorieGoal, fresh = !acts.length && !ctx.weight && !days.length;
  const next = nextUp(d, ctx.weekGoal), now = !holdOff(d, next.key, analyse(d));
  const coach = (await shownNotes(ctx, d)).week, week = muscleAttention(acts, d.lifts, today, d.aims, WEEK_DAYS), green = allGreen(week.both);
  // Alleen wie op gewicht stuurt ziet het hier. Spier en vet veranderen te langzaam voor Home.
  const weight = app.weightAim ? bodyGoals(await weightPoints(profileId), (await goals(profileId)).outcome, today, ctx.tz).find((g) => g.id === "weight") : undefined;
  return (
    <>
      <header className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3"><Mark className="size-8 text-accent lg:hidden" /><div><h1 className="display text-xl leading-tight sm:text-2xl first-letter:uppercase">{dateDay(today)}</h1><p className="text-sm text-fg-2">Week {isoWeek(today).week}</p></div></div>
        <div className="flex items-center gap-2">{!ctx.isDemo && <Updated today={today} tz={ctx.tz} />}<Link href="/instellingen" aria-label="Instellingen" className="-mr-2 grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised lg:hidden"><Settings className="size-[22px]" strokeWidth={1.75} /></Link></div>
      </header>

      {fresh && <div className="mb-6"><Empty title="Begin met je eerste gegevens" text="Leg een activiteit vast of bekijk eerst hoe Movara eruitziet met demo-gegevens." action={<div className="flex flex-wrap justify-center gap-2"><LinkButton href="/activiteiten/nieuw" variant="primary">Activiteit toevoegen</LinkButton>{!ctx.isDemo && <DemoButton />}</div>} /></div>}

      {!fresh && <nav aria-label="Waar op letten" className="mb-3 grid grid-cols-2 gap-2">{([["gym", "/sportschool", "Gym", <Dumbbell key="i" strokeWidth={1.75} />], ["run", "/hardlopen", "Hardlopen", <Runner key="i" />]] as const).map(([key, to, name, icon]) => { const first = now && key === next.key; return (
        <LinkButton key={to} href={to} size="lg" aria-label={first ? `${name}, aangeraden voor je volgende keer` : undefined} className={`relative ${first ? "border-accent" : ""}`}>{icon}{name}{first && <span className="absolute -top-2.5 rounded-full bg-accent px-2 text-2xs font-semibold leading-4 text-accent-fg">Volgende</span>}</LinkButton>); })}</nav>}
      {!fresh && <CoachBar notes={coach} today={today} />}

      {weight && <WeightGoal g={weight} today={today} />}

      <div className={app.food ? "grid gap-3 lg:gap-4 lg:grid-cols-2 lg:items-start" : ""}>
        {app.food && <FoodDay date={date} entries={entries} foods={foods} meals={meals} quick={quickFoods(ctx.settings.quickFoods, foods)} kcal={cals}>
          {/* Vandaag staat al bovenaan de pagina. Alleen een andere dag krijgt een eigen regel. */}
          {date === today ? <h2 className="sr-only">Vandaag</h2> : <div className="-mx-2 -mt-2 mb-1 flex items-center justify-between">
            <LinkButton href={href(addDays(date, -1))} variant="ghost" size="icon" aria-label="Vorige dag" scroll={false}><ChevronLeft /></LinkButton>
            <h2 className="font-semibold first-letter:uppercase">{date >= addDays(today, -1) ? dateRelative(date, today) : dateLong(date)}</h2>
            <LinkButton href={href(addDays(date, 1))} variant="ghost" size="icon" aria-label="Volgende dag" scroll={false}><ChevronRight /></LinkButton>
          </div>}
          <div className="mb-3 flex items-end justify-between"><div><span className="figure text-[2.5rem] leading-none" data-testid="eiwit">{int(protein)}</span><Link href="/instellingen/doelen" className="ml-1.5 text-fg-2 underline decoration-line-strong underline-offset-4">van {goal} tot {top} g eiwit</Link></div><div className="flex items-center">{protein >= goal && <p><Check aria-hidden strokeWidth={2.25} className="size-5 text-good" /><span className="sr-only">Doel gehaald</span></p>}{date === today && <LinkButton href={href(addDays(date, -1))} variant="ghost" size="icon" aria-label="Vorige dag" className="-my-2 -mr-2" scroll={false}><ChevronLeft /></LinkButton>}</div></div>
          <ProteinBar value={protein} from={goal} to={top} />
          {cals && <div className="mb-4 border-t pt-3"><KeyValues rows={[{ label: "Energie", value: `${int(sum("kcal"))}${cg ? ` van ${int(cg)}` : ""} kcal` }, { label: "Koolhydraten", value: `${dec(sum("carbs"), 0)} g` }, { label: "Vet", value: `${dec(sum("fat"), 0)} g` }]} />{entries.some((e) => e.kcal === null) && <p className="mt-2 text-2xs text-fg-3">Niet van alle producten zijn deze waarden bekend.</p>}</div>}
        </FoodDay>}
        <Card className={green ? "pb-0 sm:pb-0" : ""}>
          <div className="mb-2 flex items-start justify-between"><h2 className="font-semibold">Afgelopen 7 dagen</h2><More href="/analyse">Meer</More></div>
          <div className={green ? "mb-2" : fresh ? "" : weight ? "mb-2" : "mb-4"}><WeekGoal done={lastWeek(acts, today)} goal={ctx.weekGoal} low={green || !!weight} /></div>
          {green ? (
            <details data-testid="week-klaar" className="group border-t">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm [&::-webkit-details-marker]:hidden"><Check aria-hidden strokeWidth={2.25} className="size-4 text-good" /><span className="flex-1 text-fg-2">Alle spieren genoeg getraind in 7 dagen</span><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
              <div className="pb-5 pt-2"><MuscleWeek {...week} /></div>
            </details>
          ) : !fresh && <MuscleWeek {...week} small={!!weight} />}
        </Card>
      </div>
    </>
  );
}
