import { ChevronRight } from "lucide-react";
import { BodyTile, FitnessTile, ProteinTile, StrengthTile } from "@/components/analysis";
import { CardioPart, StrengthPart } from "@/components/muscle-attention";
import { LinkButton, PageHeader } from "@/components/ui";
import { strengthRows } from "@/lib/domain/arm-strength";
import { bodyGoals, bodyRows, movingAverage } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { cardioMinutes, cardioWeeks, fitnessLine, fitnessRuns } from "@/lib/domain/fitness";
import { cardioSources, muscleAttention, muscleSources, setWeeks } from "@/lib/domain/muscle-attention";
import { proteinTrend } from "@/lib/domain/protein-trend";
import { SAME } from "@/lib/domain/strength-tests";
import { perWeek } from "@/lib/domain/week-goal";
import { getContext } from "@/server/context";
import { foodDays } from "@/server/food-days";
import { coachData, goals, weightPoints } from "@/server/queries";
import { foodSection } from "./food";
import { weightSection } from "./weight";

export const metadata = { title: "Analyse" };
const TITLE = { kracht: "Kracht", cardio: "Conditie", gewicht: "Lichaam", voeding: "Voeding" };

/** Het dashboard: vier onderwerpen met de belangrijkste cijfers; achter elk zit een eigen pagina (`deel`). */
export default async function Analyse({ searchParams }: { searchParams: Promise<{ deel?: string }> }) {
  const ctx = await getContext(), { deel } = await searchParams, d = await coachData(ctx), part = deel === "kracht" || deel === "cardio" || deel === "gewicht" || deel === "voeding" ? deel : null;
  const strength = strengthRows(d), runs = fitnessRuns(d.activities, ctx.today), minutes = { now: cardioMinutes(d.activities, ctx.today), weeks: cardioWeeks(d.activities, ctx.today) }, vo2 = fitnessLine(d.activities, ctx.today), aim = part !== "cardio" ? null : (await goals(ctx.profileId)).outcome.find((g) => g.kind === "vo2max") ?? null;
  if (part) return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/analyse", label: "Analyse" }} title={TITLE[part]} />
      {part === "kracht" ? <StrengthPart data={muscleAttention(d.activities, d.lifts, ctx.today, d.aims.focus).strength} from={muscleSources(d.activities, d.lifts, ctx.today).strength} rows={strength} focus={d.aims.focus} /> : part === "cardio" ? <CardioPart minutes={minutes} target={d.aims.minutes} runs={runs} line={vo2} goal={aim} sources={cardioSources(d.activities, ctx.today)} /> : part === "voeding" ? await foodSection(ctx) : await weightSection(ctx)}
    </div>
  );
  const [points, food, { outcome }] = await Promise.all([weightPoints(ctx.profileId), foodDays(ctx), goals(ctx.profileId)]), body = bodyRows(points, ctx.today), line = movingAverage(points).filter((p) => p.date >= addDays(ctx.today, -90)), often = perWeek(d.activities, ctx.today), change = [...strength.arms.flatMap((a) => (a.fromSets ? [] : (a.trend ?? []))), ...strength.machines].flatMap((t) => t.change ?? []);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Analyse" />
      <div className="grid grid-cols-2 gap-3">
        <FitnessTile minutes={minutes} target={d.aims.minutes} line={vo2} runs={runs} perWeek={often.cardio} goal={ctx.weekGoal.cardio} />
        <StrengthTile weeks={setWeeks(d.lifts, ctx.today, 4)} perWeek={often.strength} goal={ctx.weekGoal.strength} stronger={{ up: change.filter((c) => c >= SAME).length, of: change.length }} />
        <BodyTile last={points.at(-1)} line={line} rows={body} goals={bodyGoals(points, outcome)} today={ctx.today} />
        <ProteinTile trend={proteinTrend(food, ctx.today, ctx.protein.grams)} goal={ctx.protein.grams} top={ctx.protein.top} />
      </div>
      <div className="mt-3 text-center"><LinkButton href="/coach" variant="ghost">Vraag de coach<ChevronRight /></LinkButton></div>
    </div>
  );
}
