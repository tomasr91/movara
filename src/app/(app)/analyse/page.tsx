import app from "$app/app.config";
import { navLabel } from "@/app-config";
import { BodyTile, FitnessTile, ProteinTile, StrengthTile } from "@/components/analysis";
import { CardioPart, StrengthPart } from "@/components/muscle-attention";
import { CoachBar } from "@/components/coach-bar";
import { RaceCard, RacePart } from "@/components/race-card";
import { LinkButton, PageHeader } from "@/components/ui";
import { strengthRows } from "@/lib/domain/arm-strength";
import { bodyGoals, bodyRows, movingAverage, weightPath } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { cardioMinutes, cardioWeeks, fitnessLine, fitnessRuns } from "@/lib/domain/fitness";
import { proteinTrend } from "@/lib/domain/protein-trend";
import { raceHistory, raceView } from "@/lib/domain/race";
import { SAME } from "@/lib/domain/strength-tests";
import { gymVisits, perWeek } from "@/lib/domain/week-goal";
import { aiAvailable } from "@/server/ai";
import { shownNotes } from "@/server/coach-shown";
import { getContext } from "@/server/context";
import { foodDays } from "@/server/food-days";
import { coachData, goals, weightPoints } from "@/server/queries";
import { foodSection } from "./food";
import { stepsSection, weightSection } from "./weight";

export const metadata = { title: "Analyse" };
const TITLE = { kracht: "Kracht", cardio: "Conditie", gewicht: "Lichaam", voeding: "Voeding", doelen: app.bodyTitle, loopdoel: "Je loopdoel" };

/** Het dashboard: vier onderwerpen met de belangrijkste cijfers; achter elk zit een eigen pagina (`deel`). */
export default async function Analyse({ searchParams }: { searchParams: Promise<{ deel?: string }> }) {
  const ctx = await getContext(), { deel } = await searchParams, d = await coachData(ctx), part = deel === "kracht" || deel === "cardio" || deel === "gewicht" || (app.food && deel === "voeding") || deel === "doelen" || (deel === "loopdoel" && d.aims.race) ? deel : null;
  const strength = strengthRows(d), runs = fitnessRuns(d.activities, ctx.today), minutes = { now: cardioMinutes(d.activities, ctx.today), weeks: cardioWeeks(d.activities, ctx.today) }, vo2 = fitnessLine(d.activities, ctx.today);
  if (part) return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={part === "doelen" ? { href: "/analyse?deel=gewicht", label: "Lichaam" } : { href: "/analyse", label: navLabel(app, "/analyse") }} title={TITLE[part]} />
      {part === "loopdoel" ? <RacePart aim={d.aims.race!} now={raceView(d.activities, ctx.today, d.aims.race!)} history={raceHistory(d.activities, ctx.today, d.aims.race!)} /> : part === "kracht" ? <StrengthPart rows={strength} visits={gymVisits(d.activities, d.aims.strength, ctx.today)} /> : part === "cardio" ? <CardioPart minutes={minutes} target={d.aims.minutes} runs={runs} line={vo2} /> : part === "voeding" ? await foodSection(ctx) : part === "doelen" ? await stepsSection(ctx) : await weightSection(ctx)}
    </div>
  );
  const [points, food, { outcome }] = await Promise.all([weightPoints(ctx.profileId), foodDays(ctx), goals(ctx.profileId)]), body = bodyRows(points, ctx.today), aims = bodyGoals(points, outcome, ctx.today, ctx.tz), scale = aims.find((g) => g.id === "weight"), line = movingAverage(points).filter((p) => p.date >= addDays(ctx.today, -90)), often = perWeek(d.activities, ctx.today), change = [...strength.arms.flatMap((a) => (a.fromSets ? [] : (a.trend ?? []))), ...strength.machines].flatMap((t) => t.change ?? []);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Analyse" />
      <CoachBar long notes={(await shownNotes(ctx, d)).long} today={ctx.today} />
      {d.aims.race && <RaceCard v={raceView(d.activities, ctx.today, d.aims.race)} />}
      <div className="grid grid-cols-2 gap-3">
        <FitnessTile minutes={minutes} target={d.aims.minutes} line={vo2} runs={runs} perWeek={often.cardio} goal={ctx.weekGoal.cardio} />
        <StrengthTile weeks={gymVisits(d.activities, ctx.weekGoal.strength, ctx.today).weeks} perWeek={often.strength} goal={ctx.weekGoal.strength} stronger={{ up: change.filter((c) => c >= SAME).length, down: change.filter((c) => c <= -SAME).length, of: change.length }} />
        {/* Zonder voeding blijft er één tegel over, die dan de hele breedte krijgt. */}
        <div className={app.food ? "contents" : "col-span-2 grid"}><BodyTile last={points.at(-1)} line={line} rows={body} goals={aims} path={scale ? weightPath(points, scale, ctx.today) : null} today={ctx.today} /></div>
        {app.food && <ProteinTile trend={proteinTrend(food, ctx.today, ctx.protein.grams)} />}
      </div>
      {aiAvailable(ctx) && <div className="mt-3 text-center"><LinkButton href="/coach/chat" variant="ghost">Vraag de coach</LinkButton></div>}
    </div>
  );
}
