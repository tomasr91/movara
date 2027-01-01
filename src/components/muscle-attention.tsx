import { ChevronDown } from "lucide-react";
import Link from "~/link";
import type { StrengthRows } from "@/lib/domain/arm-strength";
import { cn } from "@/lib/cn";
import { muscleNames } from "@/lib/domain/aims";
import { enoughWord, type Attention, type CardioSource, type MuscleSource } from "@/lib/domain/muscle-attention";
import { MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";
import { dateShort, dec, duration } from "@/lib/format";
import { VO2_RUNS, type FitnessPoint } from "@/lib/domain/fitness";
import type { Minutes } from "./analysis";
import { ChartCard, SimpleBars, Trend } from "./charts";
import { MUSCLE_GRID, MuscleRows } from "./muscle-rows";
import { StrengthTrends } from "./strength-trends";
import { Card, LinkButton } from "./ui";

export type Tab = "cardio" | "strength";
export const skippedText = (tab: Tab, n: number) => tab === "strength" ? `${n} ${n === 1 ? "krachttraining" : "krachttrainingen"} zonder sets ${n === 1 ? "telt" : "tellen"} niet mee.` : `${n} ${n === 1 ? "activiteit is" : "activiteiten zijn"} niet aan spieren toe te wijzen.`;
/** Cardio kent geen sets. Hoeveel een spier meedoet is een schatting per sport, dus daar horen woorden bij en geen getallen. */
export const amount = (tab: Tab, m: { value: number; level: number }) => tab === "cardio" ? enoughWord(m.level) : !m.value ? "Niets" : `${dec(m.value)} ${dec(m.value) === "1" ? "set" : "sets"}`;

const Nothing = ({ text, href, label }: { text: string; href: string; label: string }) => <div className="rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-fg-2"><p>{text}</p><LinkButton href={href} className="mt-4">{label}</LinkButton></div>;

type Sources = Record<MuscleId, MuscleSource[]>;
/** Per spier de sets van de laatste zeven dagen naast het gemiddelde, want die twee kunnen ver uit elkaar liggen. Met een nadruk staan alleen die spieren open, de rest zit achter een tik. */
export function SetsPerMuscle({ data, week, from, focus }: { data: Attention; week: Attention; from: Sources; focus: MuscleId[] }) {
  const main = focus.length ? data.muscles.filter((m) => focus.includes(m.id)) : data.muscles.filter((m) => m.value), others = focus.length ? data.muscles.filter((m) => m.value && !focus.includes(m.id)) : [], skipped = data.skipped > 0 && skippedText("strength", data.skipped);
  const now = (id: MuscleId) => week.muscles.find((m) => m.id === id)!, fine = (list: { level: number }[]) => `${list.filter((m) => m.level >= 1).length} van ${list.length}`;
  const rows = (list: typeof main) => list.map((m) => ({ id: m.id, name: MUSCLE_LABEL[m.id], level: m.level, value: dec(m.value), week: { level: now(m.id).level, value: dec(now(m.id).value) }, enough: m.enough, sum: `${dec(now(m.id).value)} sets in de laatste 7 dagen. In vier weken ${dec(m.value * 4)}, dus gemiddeld ${dec(m.value)} per week. Genoeg is ${m.enough} per week. Cardio telt hier niet mee.`, sources: from[m.id] }));
  return <><h2 className="text-base">{focus.length ? `Krijgen je ${muscleNames(focus)} genoeg?` : "Krijgen je spieren genoeg?"}</h2><p className="mb-1 text-sm text-fg-2">Krachtsets per week, bij 4 weken het gemiddelde</p>
    <div aria-hidden className={cn(MUSCLE_GRID, "text-sm text-fg-2")}><span /><span>7 dagen</span><span>4 weken</span><span className="text-right">Nodig</span></div><MuscleRows rows={rows(main)} />
    {others.length > 0 && <details className="group -mb-3 mt-1 border-t"><summary className={cn(MUSCLE_GRID, "min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden")}><span className="font-medium">Andere</span><span className="text-sm text-fg-2"><span className="sr-only">7 dagen </span>{fine(others.map((m) => now(m.id)))}</span><span className="text-sm text-fg-2"><span className="sr-only">gemiddeld </span>{fine(others)}</span><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 justify-self-end text-fg-3 group-open:rotate-180" /></summary><div className="pb-2"><MuscleRows rows={rows(others)} /></div></details>}
    {skipped && <p className="mt-3 text-sm text-fg-2">{skipped}</p>}</>;
}
/** Kracht op Analyse beantwoordt twee vragen: word je sterker, en krijgen de spieren waar je op let genoeg sets. */
export function StrengthPart({ data, week, rows, from, focus }: { data: Attention; week: Attention; from: Sources; rows: StrengthRows; focus: MuscleId[] }) {
  const skipped = data.skipped > 0 && skippedText("strength", data.skipped);
  return (
    <div className="space-y-3">
      {rows.arms.length + rows.machines.length > 0 && <StrengthTrends rows={rows} />}
      {data.counted ? <Card><SetsPerMuscle data={data} week={week} from={from} focus={focus} /></Card>
        : <Nothing text={`In de laatste vier weken staan er nog geen sets. Die komen binnen via COMMIT.${skipped ? ` ${skipped}` : ""}`} href="/instellingen/integraties" label="COMMIT koppelen" />}
    </div>
  );
}

/** Conditie op Analyse: je minuten per week en waar die vandaan komen. De lijn van je VO2 max komt erbij zodra er genoeg loops zijn. */
export function CardioPart({ minutes, target, runs, line, sources }: { minutes: Minutes; target: number; runs: { count: number; enough: boolean }; line: FitnessPoint[]; sources: CardioSource[] }) {
  const most = Math.max(1, ...sources.map((s) => s.seconds));
  return (
    <div className="space-y-3">
      {minutes.weeks.some((w) => w.minutes) && <ChartCard title="Cardio per week" sub="Gemiddeld, laatste 4 weken" value={`${dec(minutes.now)} min`} table={{ head: ["Week tot en met", "Minuten"], rows: [...minutes.weeks].reverse().map((w) => [dateShort(w.to), w.minutes]) }}><SimpleBars data={minutes.weeks.map((w) => ({ key: w.to, label: dateShort(w.to), long: `${dateShort(w.from)} tot en met ${dateShort(w.to)}`, value: w.minutes }))} unit="min" color="var(--c-run)" height={190} target={{ value: target, label: "Doel" }} /></ChartCard>}
      {sources.length ? <Card><h2 className="mb-1.5 text-base">Cardio <span className="text-sm font-normal text-fg-2">laatste 4 weken</span></h2>
        <ul>{sources.map((s) => <li key={s.id}><Link href={`/activiteiten?dag=${s.last}`} className="-mx-2 grid min-h-10 grid-cols-[6.5rem_1fr_4rem] items-center gap-3 rounded-[10px] px-2 hover:bg-raised"><span className="truncate font-medium">{s.name}</span><span aria-hidden className="h-2.5 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px]" style={{ width: `${(s.seconds / most) * 100}%`, background: "var(--c-run)" }} /></span><span className="figure text-right">{duration(s.seconds)}</span></Link></li>)}</ul></Card>
        : <Nothing text="In de laatste vier weken staat er nog geen cardio." href="/activiteiten/nieuw" label="Activiteit toevoegen" />}
      {runs.enough && line.length > 0 && <ChartCard title="VO2 max" sub="Hoger is fitter" value={dec(line.at(-1)!.value)} table={{ head: ["Datum", "VO2 max"], rows: [...line].reverse().map((p) => [dateShort(p.date), dec(p.value)]) }}><Trend data={line} unit="count" color="var(--c-run)" valueLabel="VO2 max" height={180} /></ChartCard>}
      {!runs.enough && line.length > 0 && <Card data-testid="vo2-wacht"><div className="flex items-center justify-between gap-3"><h2 className="text-base">VO2 max</h2><span role="img" aria-label={`${runs.count} van ${VO2_RUNS} loops`} className="flex gap-1.5">{Array.from({ length: VO2_RUNS }, (_, i) => <span key={i} className={`size-3 rounded-full ${i < runs.count ? "bg-good" : "bg-track"}`} />)}</span></div><p className="mt-1 text-sm text-fg-2">Komt terug na {VO2_RUNS} loops met goede gps in 12 weken.</p></Card>}
    </div>
  );
}
