import { FoodPatternCard } from "@/components/food-pattern";
import { ChartCard, SimpleBars } from "@/components/charts";
import { Empty } from "@/components/ui";
import { foodPatterns } from "@/lib/domain/food-patterns";
import { portion } from "@/lib/domain/food-plan";
import { proteinTrend } from "@/lib/domain/protein-trend";
import { quickFoods } from "@/lib/domain/quick-foods";
import { dateShort } from "@/lib/format";
import type { Ctx } from "@/server/context";
import { foodDays } from "@/server/food-days";
import { foodLibrary } from "@/server/nutrition";
import { sportActivities } from "@/server/queries";

/** Eiwit over de laatste vier weken, achter Analyse, met wat daarin opvalt. Een functie om dezelfde reden als `weightSection`. */
export async function foodSection(ctx: Ctx) {
  const [days, foods, activities] = await Promise.all([foodDays(ctx), foodLibrary(ctx.profileId, ctx.settings.quickFoods), sportActivities(ctx.profileId)]), by = new Map(foods.map((f) => [f.id, f.protein]));
  const t = proteinTrend(days, ctx.today, ctx.protein.grams, 28), first = t.days.findIndex((d) => d.grams), shown = first < 0 ? [] : t.days.slice(Math.min(first, 21));
  const patterns = foodPatterns({ today: ctx.today, days, sport: new Set(activities.map((a) => a.date)), portions: quickFoods(ctx.settings.quickFoods, foods).map((x) => ({ ...portion(x.label, by.get(x.foodId) ?? 0, x.grams), foodId: x.foodId })) });
  if (!shown.length) return <Empty title="Nog geen eiwit ingevuld" text="Vul op Home in wat je eet. Vanaf morgen zie je hier hoeveel eiwit je per dag haalt." />;
  return (
    <div className="space-y-3">
      <ChartCard title="Eiwit per dag" sub={t.perDay === null ? "Nog geen volle dag ingevuld" : "Gemiddeld, laatste 7 dagen"} value={t.perDay === null ? undefined : `${t.perDay} g`} table={{ head: ["Dag", "Eiwit", "Doel"], rows: [...shown].reverse().map((d) => [dateShort(d.date), d.grams ? `${d.grams} g${d.full ? "" : ", niet af"}` : "–", `${d.goal} g`]) }}>
        <SimpleBars data={shown.map((d) => ({ key: d.date, label: dateShort(d.date), long: `${dateShort(d.date)}${d.full || !d.grams ? "" : ", niet af"}`, value: d.grams, color: d.grams >= d.goal ? "var(--good)" : d.full ? "var(--enough-low)" : "var(--enough-none)" }))} unit="g" height={200} target={{ value: ctx.protein.grams, label: "Doel" }} />
        <p className="mt-2 text-sm text-fg-2">Grijs is niet af ingevuld en telt niet mee in het gemiddelde.</p>
      </ChartCard>
      {patterns.map((x) => <FoodPatternCard key={x.key} p={x} />)}
    </div>
  );
}
