import Link from "next/link";
import { FitnessGoal, type Aim } from "./fitness-goal";
import type { StrengthRows } from "@/lib/domain/arm-strength";
import { enoughWord, setsPerWeek, type Attention, type CardioSource, type MuscleSource, type SetWeek } from "@/lib/domain/muscle-attention";
import { enoughSets } from "@/lib/domain/strength";
import { MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";
import { dateShort, dec, duration } from "@/lib/format";
import { VO2_RUNS, WEEK_MINUTES, type FitnessPoint } from "@/lib/domain/fitness";
import type { Minutes } from "./analysis";
import { ChartCard, SimpleBars, Trend } from "./charts";
import { MuscleRows } from "./muscle-rows";
import { StrengthTrends } from "./strength-trends";
import { Card, LinkButton } from "./ui";

export type Tab = "cardio" | "strength";
export const skippedText = (tab: Tab, n: number) => tab === "strength" ? `${n} ${n === 1 ? "krachttraining" : "krachttrainingen"} zonder sets ${n === 1 ? "telt" : "tellen"} niet mee.` : `${n} ${n === 1 ? "activiteit is" : "activiteiten zijn"} niet aan spieren toe te wijzen.`;
/** Cardio kent geen sets. Hoeveel een spier meedoet is een schatting per sport, dus daar horen woorden bij en geen getallen. */
export const amount = (tab: Tab, m: { value: number; level: number }) => tab === "cardio" ? enoughWord(m.level) : !m.value ? "Niets" : `${dec(m.value)} ${dec(m.value) === "1" ? "set" : "sets"}`;

const Nothing = ({ text, href, label }: { text: string; href: string; label: string }) => <div className="rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-fg-2"><p>{text}</p><LinkButton href={href} className="mt-4">{label}</LinkButton></div>;

type Sources = Record<MuscleId, MuscleSource[]>;
/** Een balk per spier met de sets per week. */
export function SetsPerMuscle({ data, from }: { data: Attention; from: Sources }) {
  const used = data.muscles.filter((m) => m.value), none = data.muscles.filter((m) => !m.value).map((m) => MUSCLE_LABEL[m.id].toLowerCase()), skipped = data.skipped > 0 && skippedText("strength", data.skipped);
  const rows = used.map((m) => ({ id: m.id, name: MUSCLE_LABEL[m.id], level: m.level, value: dec(m.value), enough: enoughSets(m.id), sum: `${dec(m.value * 4)} sets in vier weken, dus ${dec(m.value)} per week. Genoeg is ${enoughSets(m.id)}.`, sources: from[m.id] }));
  return <><h2 className="text-base">Sets per spier</h2><p className="mb-1.5 text-sm text-fg-2">Gemiddeld per week, laatste 4 weken</p><MuscleRows rows={rows} />{(none.length > 0 || skipped) && <p className="mt-2 text-sm text-fg-2">{none.length > 0 && `Niets: ${none.join(", ")}. `}{skipped}</p>}</>;
}
/** Kracht op Analyse: eerst hoeveel sets je per week doet, dan of elke spier genoeg sets krijgt, dan hoe sterk je bent per apparaat. */
export function StrengthPart({ data, rows, from, weeks }: { data: Attention; from: Sources; rows: StrengthRows; weeks: SetWeek[] }) {
  const skipped = data.skipped > 0 && skippedText("strength", data.skipped);
  return (
    <div className="space-y-3">
      {weeks.some((w) => w.sets) && <ChartCard title="Sets per week" sub="Gemiddeld, laatste 4 weken" value={dec(setsPerWeek(weeks.slice(-4)))} table={{ head: ["Week tot en met", "Sets"], rows: [...weeks].reverse().map((w) => [dateShort(w.to), w.sets]) }}><SimpleBars data={weeks.map((w) => ({ key: w.to, label: dateShort(w.to), long: `${dateShort(w.from)} tot en met ${dateShort(w.to)}`, value: w.sets }))} unit="sets" color="var(--c-strength)" height={170} /></ChartCard>}
      {data.counted ? <Card><SetsPerMuscle data={data} from={from} /></Card>
        : <Nothing text={`In de laatste vier weken staan er nog geen sets. Die komen binnen via COMMIT.${skipped ? ` ${skipped}` : ""}`} href="/instellingen/integraties" label="COMMIT koppelen" />}
      {rows.arms.length + rows.machines.length > 0 && <StrengthTrends rows={rows} />}
    </div>
  );
}

/** Conditie op Analyse: je minuten per week en waar die vandaan komen. De lijn van je VO2 max komt erbij zodra er genoeg loops zijn. */
export function CardioPart({ minutes, runs, line, goal, sources }: { minutes: Minutes; runs: { count: number; enough: boolean }; line: FitnessPoint[]; goal: Aim | null; sources: CardioSource[] }) {
  const most = Math.max(1, ...sources.map((s) => s.seconds));
  return (
    <div className="space-y-3">
      {minutes.weeks.some((w) => w.minutes) && <ChartCard title="Cardio per week" sub="Gemiddeld, laatste 4 weken" value={`${dec(minutes.now)} min`} table={{ head: ["Week tot en met", "Minuten"], rows: [...minutes.weeks].reverse().map((w) => [dateShort(w.to), w.minutes]) }}><SimpleBars data={minutes.weeks.map((w) => ({ key: w.to, label: dateShort(w.to), long: `${dateShort(w.from)} tot en met ${dateShort(w.to)}`, value: w.minutes }))} unit="min" height={190} target={{ value: WEEK_MINUTES, label: "Doel" }} /></ChartCard>}
      {sources.length ? <Card><h2 className="mb-1.5 text-base">Cardio <span className="text-sm font-normal text-fg-2">laatste 4 weken</span></h2>
        <ul>{sources.map((s) => <li key={s.id}><Link href={`/activiteiten?dag=${s.last}`} className="-mx-2 grid min-h-10 grid-cols-[6.5rem_1fr_4rem] items-center gap-3 rounded-[10px] px-2 hover:bg-raised"><span className="truncate font-medium">{s.name}</span><span aria-hidden className="h-2.5 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px]" style={{ width: `${(s.seconds / most) * 100}%`, background: `var(--c-${s.category})` }} /></span><span className="figure text-right">{duration(s.seconds)}</span></Link></li>)}</ul></Card>
        : <Nothing text="In de laatste vier weken staat er nog geen cardio." href="/activiteiten/nieuw" label="Activiteit toevoegen" />}
      {runs.enough && line.length > 0 && <ChartCard title="VO2 max" sub="Hoger is fitter" value={dec(line.at(-1)!.value)} table={{ head: ["Datum", "VO2 max"], rows: [...line].reverse().map((p) => [dateShort(p.date), dec(p.value)]) }}><Trend data={line} unit="count" valueLabel="VO2 max" height={180} target={goal ? { value: goal.target, label: "Doel" } : undefined} /><FitnessGoal goal={goal} now={line.at(-1)!.value} /></ChartCard>}
      {!runs.enough && line.length > 0 && <Card data-testid="vo2-wacht"><div className="flex items-center justify-between gap-3"><h2 className="text-base">VO2 max</h2><span role="img" aria-label={`${runs.count} van ${VO2_RUNS} loops`} className="flex gap-1.5">{Array.from({ length: VO2_RUNS }, (_, i) => <span key={i} className={`size-3 rounded-full ${i < runs.count ? "bg-good" : "bg-track"}`} />)}</span></div><p className="mt-1 text-sm text-fg-2">Komt terug na {VO2_RUNS} loops met goede gps in 12 weken.</p></Card>}
    </div>
  );
}
