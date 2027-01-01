import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { WEEK_MINUTES, type FitnessPoint } from "@/lib/domain/fitness";
import { setsPerWeek, type SetWeek } from "@/lib/domain/muscle-attention";
import { dateRelative, dateShort, dec } from "@/lib/format";
import { WeighButton } from "./body-client";
import { Card } from "./ui";

const Big = ({ value, children }: { value: string; children?: ReactNode }) => <p className="leading-tight"><span className="figure mr-1 text-3xl">{value}</span> <span className="text-sm text-fg-2">{children}</span></p>;
const Head = ({ title }: { title: string }) => <div className="flex items-center justify-between"><h2 className="text-base">{title}</h2><ChevronRight aria-hidden className="size-5 text-fg-3" strokeWidth={1.75} /></div>;
const Tile = ({ href, title, children }: { href: string; title: string; children: ReactNode }) => <Link href={href} data-testid="onderdeel" className="block rounded-2xl border bg-card p-4 transition-colors duration-150 hover:bg-raised"><Head title={title} />{children}</Link>;

/** Sets per week, met het getal boven elke balk en de laatste dag eronder. */
function SetBars({ weeks }: { weeks: SetWeek[] }) {
  const top = Math.max(1, ...weeks.map((w) => w.sets));
  return (
    <ol className="mt-3 flex gap-2">{weeks.map((w) => (
      <li key={w.to} data-testid="week-sets" className="flex flex-1 flex-col text-center">
        <span className="flex h-24 flex-col justify-end"><span className="figure text-sm leading-tight">{w.sets}<span className="sr-only"> sets</span></span><span aria-hidden className="mt-1 rounded-[4px]" style={{ height: Math.max(3, (w.sets / top) * 72), background: w.sets ? "var(--c-strength)" : "var(--enough-none)" }} /></span>
        <span className="mt-1.5 whitespace-nowrap text-2xs text-fg-2">t/m {dateShort(w.to)}</span>
      </li>))}</ol>
  );
}
/** Hoeveel je deed in de afgelopen vier weken. Sets per spier en hoe sterk je bent staan op de pagina erachter. */
export function StrengthTile({ weeks, text }: { weeks: SetWeek[]; /** Zonder sets. */ text: string }) {
  return (
    <Tile href="/analyse?deel=kracht" title="Kracht">
      {weeks.some((w) => w.sets) ? <><Big value={dec(setsPerWeek(weeks))}>sets per week, laatste {weeks.length} weken</Big><SetBars weeks={weeks} /></> : <p className="mt-1 text-fg-2">{text}</p>}
    </Tile>
  );
}

export type Minutes = { now: number; weeks: { from: string; to: string; minutes: number }[] };
/** Minuten cardio per week in het klein, met een stippellijn op waar je naartoe werkt. */
function WeekBars({ weeks }: { weeks: Minutes["weeks"] }) {
  const top = Math.max(WEEK_MINUTES, ...weeks.map((w) => w.minutes));
  return (
    <div role="img" aria-label={`Minuten per week, van oud naar nieuw: ${weeks.map((w) => w.minutes).join(", ")}. Doel ${WEEK_MINUTES}`} className="relative mt-3 flex items-end gap-2" style={{ height: 64 }}>
      <span className="absolute inset-x-0 z-10 border-t border-dashed border-fg-2" style={{ bottom: (WEEK_MINUTES / top) * 64 }} />
      {weeks.map((w) => <span key={w.to} className="flex-1 rounded-[4px]" style={{ height: Math.max(3, (w.minutes / top) * 64), background: w.minutes >= WEEK_MINUTES ? "var(--good)" : w.minutes ? "var(--enough-low)" : "var(--enough-none)" }} />)}
    </div>
  );
}

const W = 340, H = 80, PAD = 8;
/** Het verloop in het klein. De grafiek met assen en tabel staat op de pagina erachter. */
export function Spark({ line, target, label = `Doel ${dec(target ?? 0)}` }: { line: FitnessPoint[]; target: number | null; label?: string }) {
  const t = line.map((p) => Date.parse(p.date)), all = [...line.map((p) => p.value), ...(target ? [target] : [])], lo = Math.min(...all), hi = Math.max(...all), long = t.at(-1)! - t[0] || 1, high = hi - lo || 1;
  const x = (n: number) => PAD + ((n - t[0]) / long) * (W - 2 * PAD), y = (v: number) => H - PAD - ((v - lo) / high) * (H - 2 * PAD - (target ? 12 : 0));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Van ${dec(line[0].value)} naar ${dec(line.at(-1)!.value)}${target ? `, ${label.toLowerCase()}` : ""}`} className="mt-2 w-full">
      {target && <><line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="var(--fg-2)" strokeDasharray="5 4" /><text x={W} y={y(target) - 6} textAnchor="end" fontSize="12" fill="var(--fg-2)">{label}</text></>}
      <polyline points={line.map((p, i) => `${x(t[i])},${y(p.value)}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(t.at(-1)!)} cy={y(line.at(-1)!.value)} r="4.5" fill="var(--accent)" />
    </svg>
  );
}
export function FitnessTile({ minutes, line, target, text }: { minutes: Minutes; /** Leeg zolang er te weinig loops zijn. */ line: FitnessPoint[]; target: number | null; /** Zonder cardio. */ text: string }) {
  const now = line.at(-1)?.value, left = target && now ? Math.round((target - now) * 10) / 10 : null;
  return (
    <Tile href="/analyse?deel=cardio" title="Conditie">
      {now ? <><Big value={dec(now)}>VO2 max{left !== null && (left > 0 ? `, nog ${dec(left)} tot je doel` : ", doel gehaald")}</Big>{line.length > 1 && <Spark line={line} target={target} />}</> : minutes.weeks.some((w) => w.minutes) ? <><Big value={dec(minutes.now)}>min cardio per week</Big><WeekBars weeks={minutes.weeks} /><p className="mt-2 text-2xs text-fg-2">Laatste 8 weken, streep is {WEEK_MINUTES} min</p></> : <p className="mt-1 text-fg-2">{text}</p>}
    </Tile>
  );
}

export function WeightTile({ last, trend, today, initial }: { last: { date: string; value: number; fat: number | null; muscle: number | null } | undefined; /** Pas als er genoeg metingen zijn. */ trend: string | null; today: string; initial: string }) {
  return (
    <Card data-testid="onderdeel">
      <Link href="/analyse?deel=gewicht" className="-m-2 block rounded-lg p-2 hover:bg-raised"><Head title="Gewicht" /></Link>
      <div className="flex items-center justify-between gap-3">{last ? <Big value={dec(last.value)}>kg, {trend ? trend.toLowerCase() : dateRelative(last.date, today).toLowerCase()}</Big> : <p className="text-fg-2">Nog geen meting</p>}<WeighButton today={today} weight={initial} /></div>
      {last && (last.fat !== null || last.muscle !== null) && <p data-testid="lichaam" className="mt-1 text-sm text-fg-2">{last.muscle !== null && `Spier ${dec(last.muscle)} kg`}{last.muscle !== null && last.fat !== null && ", "}{last.fat !== null && `${last.muscle !== null ? "vet" : "Vet"} ${dec(last.fat)}%`}</p>}
    </Card>
  );
}
