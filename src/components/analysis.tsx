import { ChevronRight } from "lucide-react";
import Link from "~/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { BodyGoal, BodyRow } from "@/lib/domain/body";
import { weekdayShort } from "@/lib/domain/dates";
import { VO2_RUNS, type FitnessPoint } from "@/lib/domain/fitness";
import type { ProteinTrend } from "@/lib/domain/protein-trend";
import type { GymWeek } from "@/lib/domain/week-goal";
import { dateRelative, dec } from "@/lib/format";
import { GoalTrack } from "./body-parts";
import { GymDots } from "./gym-weeks";

/** Een kerncijfer onder de grafiek. `good` kleurt alleen als er een doel bij hoort. */
type Kpi = { label: string; value: string; good?: boolean };
/** Eén onderwerp: het belangrijkste cijfer, een klein beeld met de periode eronder en een paar kerncijfers. Een tik opent de rest. */
function Tile({ href, title, value, unit, caption, kpis, children }: { href: string; title: string; value: string | null; /** Wat het cijfer is, of waarom het er nog niet is. */ unit: string; caption?: string; kpis: Kpi[]; children?: ReactNode }) {
  return (
    <Link href={href} data-testid="onderdeel" className="flex min-w-0 flex-col rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:bg-raised">
      <span className="flex items-center justify-between"><h2 className="text-base">{title}</h2><ChevronRight aria-hidden className="-mr-1 size-4 text-fg-3" strokeWidth={1.75} /></span>
      {value !== null && <span className="figure mt-1 text-3xl leading-tight">{value}</span>}<span className={cn("text-sm text-fg-2", value === null && "mt-1")}>{unit}</span>
      {children && <span className="mt-3 block">{children}</span>}
      {caption && <span className="mt-1.5 text-2xs text-fg-2">{caption}</span>}
      {kpis.length > 0 && <dl className="mt-auto pt-3">{kpis.map((k) => <div key={k.label} className="flex items-baseline justify-between gap-1 border-t py-1.5 text-sm last:pb-0"><dt className="text-[13px] text-fg-2">{k.label}</dt><dd className={cn("figure whitespace-nowrap text-right", k.good && "text-good")}>{k.value}</dd></div>)}</dl>}
    </Link>
  );
}

const HIGH = 60;
type BarItem = { key: string; value: number; color: string; top?: string; label?: string };
/** Kleine staven, met een stippellijn op je doel als dat er is. */
function Bars({ items, goal, text }: { items: BarItem[]; goal?: number; text: string }) {
  const top = Math.max(1, goal ?? 0, ...items.map((i) => i.value)), named = items.some((i) => i.label);
  return (
    <span role="img" aria-label={text} className="block">
      <span className={cn("relative flex items-end", items.length > 4 ? "gap-1" : "gap-1.5")} style={{ height: HIGH + (items.some((i) => i.top) ? 18 : 0) }}>
        {goal !== undefined && <span className="absolute inset-x-0 z-10 border-t border-dashed border-fg-2" style={{ bottom: (goal / top) * HIGH }} />}
        {items.map((i) => <span key={i.key} className="flex flex-1 flex-col text-center">{i.top && <span className="figure mb-0.5 text-2xs leading-4">{i.top}</span>}<span className="rounded-[4px]" style={{ height: Math.max(3, (i.value / top) * HIGH), background: i.value ? i.color : "var(--enough-none)" }} /></span>)}
      </span>
      {named && <span className="mt-1 flex gap-1">{items.map((i) => <span key={i.key} className="flex-1 text-center text-2xs text-fg-2">{i.label}</span>)}</span>}
    </span>
  );
}

/** Kracht: hoe vaak je gaat tegenover je doel, en of je er sterker van wordt. */
export function StrengthTile({ weeks, perWeek, goal, stronger }: { weeks: GymWeek[]; perWeek: number; goal: number; /** Apparaten met een krachtmeting, tegenover drie maanden geleden. */ stronger: { up: number; down: number; of: number } }) {
  const any = weeks.some((w) => w.times);
  return (
    <Tile href="/analyse?deel=kracht" title="Kracht" value={any ? dec(perWeek) : null} unit={any ? "keer gym per week, gemiddeld over 4 weken" : "Nog niet naar de gym in acht weken"} caption={any ? `8 weken, doel ${goal}` : undefined}
      kpis={([["Sterker", stronger.up], ["Minder sterk", stronger.down]] as const).flatMap(([label, n]) => (n ? [{ label, value: `${n} van ${stronger.of}` }] : []))}>
      {any && <GymDots weeks={weeks} goal={goal} small />}
    </Tile>
  );
}

export type Minutes = { now: number; weeks: { from: string; to: string; minutes: number }[] };
/** Conditie: minuten per week tegenover je doel, hoe vaak, en je VO2 max zodra er genoeg loops zijn. */
export function FitnessTile({ minutes, target, line, runs, perWeek, goal }: { minutes: Minutes; /** Minuten cardio per week. */ target: number; line: FitnessPoint[]; runs: { count: number; enough: boolean }; perWeek: number; goal: number }) {
  const any = minutes.weeks.some((w) => w.minutes), vo2 = runs.enough ? line.at(-1) : undefined;
  return (
    <Tile href="/analyse?deel=cardio" title="Conditie" value={any ? dec(minutes.now) : null} unit={any ? "min cardio per week, gemiddeld over 4 weken" : "Nog geen cardio in acht weken"} caption={any ? `8 weken, doel ${target}` : undefined}
      kpis={[{ label: "Keer per week", value: `${dec(perWeek)} van ${goal}`, good: perWeek >= goal }, ...(vo2 ? [{ label: "VO2 max", value: dec(vo2.value) }] : line.length ? [{ label: "VO2 max", value: `na ${VO2_RUNS - runs.count} ${VO2_RUNS - runs.count === 1 ? "loop" : "loops"}` }] : [])]}>
      {any && <Bars goal={target} text={`Minuten per week, van oud naar nieuw: ${minutes.weeks.map((w) => w.minutes).join(", ")}. Doel ${target}`} items={minutes.weeks.map((w) => ({ key: w.to, value: w.minutes, color: w.minutes >= target ? "var(--good)" : "var(--enough-low)" }))} />}
    </Tile>
  );
}

const W = 148, PAD = 5;
/** Het verloop in het klein. De grafiek met assen en tabel staat op de pagina erachter. */
function Line({ line }: { line: { date: string; value: number }[] }) {
  const t = line.map((p) => Date.parse(p.date)), v = line.map((p) => p.value), lo = Math.min(...v), high = Math.max(...v) - lo || 1, long = t.at(-1)! - t[0] || 1;
  const x = (i: number) => PAD + ((t[i] - t[0]) / long) * (W - 2 * PAD), y = (n: number) => HIGH - PAD - ((n - lo) / high) * (HIGH - 2 * PAD);
  return <svg viewBox={`0 0 ${W} ${HIGH}`} role="img" aria-label={`Van ${dec(line[0].value)} naar ${dec(line.at(-1)!.value)} kg`} className="w-full"><polyline points={line.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--fg-2)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(line.length - 1)} cy={y(line.at(-1)!.value)} r="3.5" fill="var(--fg-2)" /></svg>;
}
/** Lichaam: je gewicht, en met een doel hoe ver je bent met spier en vet. Zonder doel het verloop van je gewicht. */
export function BodyTile({ last, line, rows, goals, today }: { last: { date: string; value: number } | undefined; /** Het gemiddelde over zeven dagen. */ line: { date: string; value: number }[]; rows: BodyRow[]; goals: BodyGoal[]; today: string }) {
  const muscle = rows.find((r) => r.id === "muscle"), fat = rows.find((r) => r.id === "fat"), has = (id: string) => goals.some((g) => g.id === id);
  // Een doel voor je gewicht telt op het weekgemiddelde, dus dan is dat het cijfer. Anders staan er twee verschillende gewichten.
  const mean = goals.find((g) => g.id === "weight");
  return (
    <Tile href="/analyse?deel=gewicht" title="Lichaam" value={mean ? dec(mean.now) : last ? dec(last.value) : null} unit={mean ? "kg, gemiddeld over 7 dagen" : last ? `kg, ${dateRelative(last.date, today).toLowerCase()}` : "Nog geen meting"} caption={!goals.length && line.length > 1 ? `Gewicht, ${line.length} metingen` : undefined}
      kpis={[...(muscle && !has("muscle") ? [{ label: "Spier", value: `${dec(muscle.now)} kg` }] : []), ...(fat && !has("fat") ? [{ label: "Vet", value: `${dec(fat.now)}%` }] : [])]}>
      {goals.length ? <span className={cn("flex flex-col gap-7", !mean && "pt-3")}>{goals.map((g) => <GoalTrack key={g.id} g={g} today={today} small bare={g === mean} />)}</span> : line.length > 1 && <Line line={line} />}
    </Tile>
  );
}

/** Je gewichtsdoel op Home: hetzelfde cijfer en dezelfde balk als bij Analyse, in twee regels zodat het spierfiguur in beeld blijft. */
export const WeightGoal = ({ g, today }: { g: BodyGoal; today: string }) => (
  <Link href="/analyse?deel=gewicht" data-testid="gewichtsdoel" className="mb-3 block rounded-2xl border bg-card px-3.5 py-3 transition-colors duration-150 hover:bg-raised">
    <span className="mb-2 flex items-center justify-between"><span className="text-sm text-fg-2"><span className="figure text-[1.625rem] leading-tight text-fg">{dec(g.now)}</span> kg, gemiddeld over 7 dagen</span><ChevronRight aria-hidden className="-mr-1 size-4 text-fg-3" strokeWidth={1.75} /></span>
    <GoalTrack g={g} today={today} small bare />
  </Link>
);

/** Voeding: eiwit per dag, groen op dagen met genoeg. Een dag die niet af is ingevuld blijft grijs. Het doel zelf staat op Home. */
export function ProteinTile({ trend }: { trend: ProteinTrend }) {
  const week = trend.days.slice(-7), any = week.some((d) => d.grams);
  return (
    <Tile href="/analyse?deel=voeding" title="Voeding" value={trend.perDay === null ? null : dec(trend.perDay)} unit={trend.perDay !== null ? "g eiwit per dag" : any ? "Nog geen volle dag ingevuld" : "Nog niets ingevuld deze week"} caption={any ? "Laatste 7 dagen" : undefined}
      kpis={any ? [{ label: "Genoeg", value: `${trend.met} van 7` }] : []}>
      {any && <Bars text={`Gram eiwit per dag: ${week.map((d) => `${weekdayShort(d.date)} ${d.grams}`).join(", ")}`} items={week.map((d) => ({ key: d.date, value: d.grams, color: d.grams >= d.goal ? "var(--good)" : d.full ? "var(--enough-low)" : "var(--enough-none)", label: weekdayShort(d.date) }))} />}
    </Tile>
  );
}

/** Het verloop met een doellijn, voor de coach. */
