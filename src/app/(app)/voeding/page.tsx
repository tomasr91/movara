import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { FoodDay } from "@/components/food-day";
import { FoodTabs } from "@/components/tabs";
import { Card, KeyValues, Lane, LinkButton, PageHeader } from "@/components/ui";
import { addDays, isDay } from "@/lib/domain/dates";
import { dateLong, dateRelative, dec, int } from "@/lib/format";
import { aiAvailable } from "@/server/ai";
import { getContext } from "@/server/context";
import { dayEntries, foodLibrary, mealList } from "@/server/nutrition";
import { nutritionDays } from "@/server/queries";

export const metadata = { title: "Voeding" };
export default async function FoodPage({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), q = await searchParams, date = isDay(q.dag) && q.dag <= ctx.today ? q.dag : ctx.today, href = (d: string) => (d === ctx.today ? "/voeding" : `/voeding?dag=${d}`);
  const [entries, foods, meals, days] = await Promise.all([dayEntries(ctx.profileId, date), foodLibrary(ctx.profileId), mealList(ctx.profileId), nutritionDays(ctx)]);
  const goal = days.find((d) => d.date === date)?.goal ?? ctx.protein.grams, sum = (k: "protein" | "kcal" | "carbs" | "fat") => entries.reduce((n, e) => n + (e[k] ?? 0), 0), protein = sum("protein"), cals = ctx.settings.trackCalories, cg = ctx.settings.calorieGoal;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Voeding" /><FoodTabs />
      <div className="mb-3 flex items-center justify-between"><LinkButton href={href(addDays(date, -1))} variant="ghost" size="icon" aria-label="Vorige dag" className="-ml-2" scroll={false}><ChevronLeft /></LinkButton><h2 className="text-lg first-letter:uppercase">{date >= addDays(ctx.today, -1) ? dateRelative(date, ctx.today) : dateLong(date)}</h2><LinkButton href={href(addDays(date, 1))} variant="ghost" size="icon" aria-label="Volgende dag" className={`-mr-2 ${date >= ctx.today ? "invisible" : ""}`} scroll={false}><ChevronRight /></LinkButton></div>
      <Card className="mb-4">
        <div className="mb-3 flex items-end justify-between"><p><span className="figure text-[2.75rem] leading-none" data-testid="eiwit">{int(protein)}</span><span className="ml-1.5 text-fg-2">van {goal} g eiwit</span></p><p className="text-fg-2">{protein >= goal ? "Doel gehaald" : `Nog ${int(Math.max(0, goal - protein))} g`}</p></div>
        <Lane value={protein} target={goal} label="Eiwit" className="h-4" />
        {cals && <div className="mt-5 border-t pt-4"><KeyValues rows={[{ label: "Energie", value: `${int(sum("kcal"))}${cg ? ` van ${int(cg)}` : ""} kcal` }, { label: "Koolhydraten", value: `${dec(sum("carbs"), 0)} g` }, { label: "Vet", value: `${dec(sum("fat"), 0)} g` }]} />{entries.some((e) => e.kcal === null) && <p className="mt-2 text-2xs text-fg-3">Niet van alle producten zijn deze waarden bekend.</p>}</div>}
        <p className="mt-4 text-2xs text-fg-3">{ctx.protein.basis === "manual" ? "Je eigen doel." : ctx.protein.basis === "weight" ? `Berekend uit je gewicht: ${dec(ctx.protein.perKg, 2)} g per kilo.` : "Voorlopig doel, tot je je gewicht vastlegt."} <Link href="/instellingen#eiwit" className="underline underline-offset-2">Aanpassen</Link></p>
      </Card>
      <FoodDay date={date} entries={entries} foods={foods} meals={meals} kcal={cals} ai={aiAvailable(ctx)} />
    </div>
  );
}
