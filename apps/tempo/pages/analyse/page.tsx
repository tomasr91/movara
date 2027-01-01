import { ChevronRight } from "lucide-react";
import Shared from "@/app/(app)/analyse/page";
import { BodyTile, FitnessTile, StrengthTile } from "@/components/analysis";
import { ChartCard, SimpleBars, Trend } from "@/components/charts";
import { Card, Empty, KeyValues, LinkButton, PageHeader } from "@/components/ui";
import { strengthRows } from "@/lib/domain/arm-strength";
import { bodyGoals, bodyRows, movingAverage } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { cardioMinutes, cardioWeeks, fitnessLine, fitnessRuns } from "@/lib/domain/fitness";
import { setWeeks } from "@/lib/domain/muscle-attention";
import { kmh, raceRuns, raceView, raceWeeks } from "@/lib/domain/race";
import { SAME } from "@/lib/domain/strength-tests";
import { perWeek } from "@/lib/domain/week-goal";
import { clock, dateShort, dec } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData, goals, weightPoints } from "@/server/queries";
import { RaceCard } from "../../components/race-card";

export const metadata = { title: "Resultaten" };
type Args = { searchParams: Promise<{ deel?: string }> };

/** Je resultaten: het loopdoel voorop, dan lichaam, kracht en conditie. De pagina's achter die drie zijn gelijk aan die van Movara. */
export default async function Results(a: Args) {
  const { deel } = await a.searchParams;
  if (deel && ["kracht", "cardio", "gewicht", "doelen"].includes(deel)) return Shared(a);
  const ctx = await getContext(), { today } = ctx, d = await coachData(ctx), aim = d.aims.race;
  if (deel === "10km" && aim) {
    const v = raceView(d.activities, today, aim), weeks = raceWeeks(d.activities, today, aim), fast = weeks.flatMap((w) => (w.kmh === null ? [] : [{ date: w.date, value: w.kmh }])), runs = raceRuns(d.activities, today).filter((r) => r.date > addDays(today, -91)).slice(-10), name = `${dec(aim.km)} km`;
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader back={{ href: "/analyse", label: "Resultaten" }} title={`${name} op ${dec(kmh(aim.pace))} km/u`} />
        {!runs.length ? <Empty title="Nog geen loops" text="Na je eerste loop zie je hier hoe ver en hoe snel je al komt." action={<LinkButton href="/hardlopen" variant="primary">Bekijk je eerste training</LinkButton>} /> : <div className="space-y-3">
          <ChartCard title={`Snelheid op ${name}`} sub="Schatting uit je snelste loop van zes weken" value={v.speed ? `${dec(kmh(v.speed.pace))} km/u` : undefined} table={{ head: ["Week tot", "Snelheid"], rows: [...fast].reverse().map((p) => [dateShort(p.date), `${dec(p.value)} km/u`]) }}><Trend data={fast} unit="kmh" color="var(--c-run)" target={{ value: kmh(aim.pace), label: "Doel" }} valueLabel="Schatting" height={200} /></ChartCard>
          <ChartCard title="Afstand per loop" sub={runs.length === 1 ? "Je laatste loop" : `Je laatste ${runs.length} loops`} table={{ head: ["Loop", "Afstand", "Per kilometer"], rows: [...runs].reverse().map((r) => [dateShort(r.date), `${dec(r.km)} km`, clock(r.pace)]) }}><SimpleBars unit="km" color="var(--c-run)" target={{ value: aim.km, label: "Doel" }} data={runs.map((r) => ({ key: r.id, label: dateShort(r.date), long: dateShort(r.date), value: Math.round(r.km * 10) / 10 }))} /></ChartCard>
          {v.speed && <Card><KeyValues rows={[{ label: `${name} nu, geschat`, value: clock(v.speed.pace * aim.km) }, { label: "Je doel", value: clock(aim.pace * aim.km) }, { label: "Gebaseerd op", value: `${dec(v.speed.from.km)} km op ${dateShort(v.speed.from.date)}` }]} /><p className="mt-3 text-sm text-fg-2">{v.speed.rough ? "Die loop was korter dan de helft van je doel, dus de schatting is grof." : "Liep je vooral rustig, dan kun je mogelijk al sneller dan dit."}</p></Card>}
        </div>}
      </div>
    );
  }
  const [points, { outcome }] = await Promise.all([weightPoints(ctx.profileId), goals(ctx.profileId)]), often = perWeek(d.activities, today), strength = strengthRows(d), change = [...strength.arms.flatMap((x) => (x.fromSets ? [] : (x.trend ?? []))), ...strength.machines].flatMap((t) => t.change ?? []);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Resultaten" />
      {aim && <RaceCard v={raceView(d.activities, today, aim)} />}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <BodyTile last={points.at(-1)} line={movingAverage(points).filter((p) => p.date >= addDays(today, -90))} rows={bodyRows(points, today)} goals={bodyGoals(points, outcome, today, ctx.tz)} today={today} />
        <StrengthTile weeks={setWeeks(d.lifts, today, 4)} perWeek={often.strength} goal={ctx.weekGoal.strength} stronger={{ up: change.filter((c) => c >= SAME).length, down: change.filter((c) => c <= -SAME).length, of: change.length }} />
        <div className="col-span-2 grid"><FitnessTile minutes={{ now: cardioMinutes(d.activities, today), weeks: cardioWeeks(d.activities, today) }} target={d.aims.minutes} line={fitnessLine(d.activities, today)} runs={fitnessRuns(d.activities, today)} perWeek={often.cardio} goal={ctx.weekGoal.cardio} /></div>
      </div>
      <div className="mt-3 text-center"><LinkButton href="/coach" variant="ghost">Vraag de coach<ChevronRight /></LinkButton></div>
    </div>
  );
}
