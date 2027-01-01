import { ChevronRight } from "lucide-react";
import { FitnessTile, StrengthTile, WeightTile } from "@/components/analysis";
import { CardioPart, StrengthPart } from "@/components/muscle-attention";
import { LinkButton, PageHeader } from "@/components/ui";
import { strengthRows } from "@/lib/domain/arm-strength";
import { muscleKg } from "@/lib/domain/body";
import { cardioMinutes, cardioWeeks, fitnessLine, fitnessRuns } from "@/lib/domain/fitness";
import { cardioSources, muscleAttention, muscleSources, setWeeks } from "@/lib/domain/muscle-attention";
import { progressRows } from "@/lib/domain/verdict";
import { inputNum } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData, goals, weightPoints } from "@/server/queries";
import { weightSection } from "./weight";

export const metadata = { title: "Analyse" };
const TITLE = { kracht: "Kracht", cardio: "Conditie", gewicht: "Gewicht" };

/** Word ik beter? Eén scherm met drie antwoorden; achter elk zit een eigen pagina (`deel`). */
export default async function Analyse({ searchParams }: { searchParams: Promise<{ deel?: string }> }) {
  const ctx = await getContext(), { deel } = await searchParams, d = await coachData(ctx), part = deel === "kracht" || deel === "cardio" || deel === "gewicht" ? deel : null;
  const runs = fitnessRuns(d.activities, ctx.today), minutes = { now: cardioMinutes(d.activities, ctx.today), weeks: cardioWeeks(d.activities, ctx.today) }, line = fitnessLine(d.activities, ctx.today), aim = part === "kracht" || part === "gewicht" ? null : (await goals(ctx.profileId)).outcome.find((g) => g.kind === "vo2max") ?? null;
  if (part) return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/analyse", label: "Analyse" }} title={TITLE[part]} />
      {part === "kracht" ? <StrengthPart data={muscleAttention(d.activities, d.lifts, ctx.today).strength} from={muscleSources(d.activities, d.lifts, ctx.today).strength} rows={strengthRows(d)} weeks={setWeeks(d.lifts, ctx.today, 8)} /> : part === "cardio" ? <CardioPart minutes={minutes} runs={runs} line={line} goal={aim} sources={cardioSources(d.activities, ctx.today)} /> : await weightSection(ctx)}
    </div>
  );
  const rows = progressRows(d), last = (await weightPoints(ctx.profileId)).at(-1);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Analyse" />
      <div className="space-y-3"><StrengthTile weeks={setWeeks(d.lifts, ctx.today, 4)} text={rows.kracht.text} /><FitnessTile minutes={minutes} line={runs.enough ? line : []} target={aim?.target ?? null} text={rows.cardio.text} /><WeightTile last={last && { ...last, muscle: muscleKg(last) }} trend={rows.gewicht.enough ? rows.gewicht.text : null} today={ctx.today} initial={inputNum(last?.value)} /></div>
      <div className="mt-3 text-center"><LinkButton href="/coach" variant="ghost">Vraag de coach<ChevronRight /></LinkButton></div>
    </div>
  );
}
