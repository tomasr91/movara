import type { ComponentProps } from "react";
import type { StrengthRows } from "@/lib/domain/arm-strength";
import { addDays } from "@/lib/domain/dates";
import { enoughWord } from "@/lib/domain/muscle-attention";
import { dateShort, dec, monthLabels } from "@/lib/format";
import { VO2_RUNS, type FitnessPoint } from "@/lib/domain/fitness";
import type { Minutes } from "./analysis";
import { ChartCard, SimpleBars, Trend } from "./charts";
import { GymWeeks } from "./gym-weeks";
import { StrengthTrends } from "./strength-trends";
import { Card, LinkButton } from "./ui";

export type Tab = "cardio" | "strength";
export const skippedText = (tab: Tab, n: number) => tab === "strength" ? `${n} ${n === 1 ? "krachttraining" : "krachttrainingen"} zonder sets ${n === 1 ? "telt" : "tellen"} niet mee.` : `${n} ${n === 1 ? "activiteit is" : "activiteiten zijn"} niet aan spieren toe te wijzen.`;
/** Cardio kent geen sets. Hoeveel een spier meedoet is een schatting per sport, dus daar horen woorden bij en geen getallen. */
export const amount = (tab: Tab, m: { value: number; level: number }) => tab === "cardio" ? enoughWord(m.level) : !m.value ? "Niets" : `${dec(m.value)} ${dec(m.value) === "1" ? "set" : "sets"}`;

const Nothing = ({ text, href, label }: { text: string; href: string; label: string }) => <div className="rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-fg-2"><p>{text}</p><LinkButton href={href} className="mt-4">{label}</LinkButton></div>;

/** Kracht op Analyse beantwoordt twee vragen: word je sterker, en ga je vaak genoeg. Sets per spier zie je op Home in het spierfiguur. */
export function StrengthPart({ rows, visits }: { rows: StrengthRows; visits: ComponentProps<typeof GymWeeks> }) {
  return (
    <div className="space-y-3">
      {rows.arms.length + rows.machines.length > 0 && <StrengthTrends rows={rows} />}
      {visits.last ? <GymWeeks {...visits} /> : <Nothing text="Er staat nog geen krachttraining. Die komen binnen via COMMIT." href="/instellingen/integraties" label="COMMIT koppelen" />}
    </div>
  );
}

/** Conditie op Analyse: je minuten per week. De lijn van je VO2 max komt erbij zodra er genoeg loops zijn. */
export function CardioPart({ minutes, target, runs, line }: { minutes: Minutes; target: number; runs: { count: number; enough: boolean }; line: FitnessPoint[] }) {
  const months = monthLabels(minutes.weeks.map((w) => addDays(w.from, 3))), any = minutes.weeks.some((w) => w.minutes);
  return (
    <div className="space-y-3">
      {any && <ChartCard title="Cardio per week" sub="Gemiddeld, laatste 4 weken" value={`${dec(minutes.now)} min`} table={{ head: ["Week tot en met", "Minuten"], rows: [...minutes.weeks].reverse().map((w) => [dateShort(w.to), w.minutes]) }}><SimpleBars data={minutes.weeks.map((w, i) => ({ key: w.to, label: months[i], long: `${dateShort(w.from)} tot en met ${dateShort(w.to)}`, value: w.minutes }))} unit="min" color="var(--c-run)" height={190} target={{ value: target, label: "Doel" }} /></ChartCard>}
      {!any && <Nothing text="In de laatste acht weken staat er nog geen cardio." href="/activiteiten/nieuw" label="Activiteit toevoegen" />}
      {runs.enough && line.length > 0 && <ChartCard title="VO2 max" sub="Hoger is fitter" value={dec(line.at(-1)!.value)} table={{ head: ["Datum", "VO2 max"], rows: [...line].reverse().map((p) => [dateShort(p.date), dec(p.value)]) }}><Trend data={line} unit="count" color="var(--c-run)" valueLabel="VO2 max" height={180} /></ChartCard>}
      {!runs.enough && line.length > 0 && <Card data-testid="vo2-wacht"><div className="flex items-center justify-between gap-3"><h2 className="text-base">VO2 max</h2><span role="img" aria-label={`${runs.count} van ${VO2_RUNS} loops`} className="flex gap-1.5">{Array.from({ length: VO2_RUNS }, (_, i) => <span key={i} className={`size-3 rounded-full ${i < runs.count ? "bg-good" : "bg-track"}`} />)}</span></div><p className="mt-1 text-sm text-fg-2">Komt terug na {VO2_RUNS} loops met goede gps in 12 weken.</p></Card>}
    </div>
  );
}
