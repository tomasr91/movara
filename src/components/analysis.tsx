import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { BodyRow } from "@/lib/domain/body";
import { weekdayShort } from "@/lib/domain/dates";
import { VO2_RUNS, type FitnessPoint } from "@/lib/domain/fitness";
import { setsPerWeek, type SetWeek } from "@/lib/domain/muscle-attention";
import type { ProteinTrend } from "@/lib/domain/protein-trend";
import { dateRelative, dec } from "@/lib/format";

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

/** Kracht: hoeveel je doet, hoe vaak je gaat en of je er sterker van wordt. */
export function StrengthTile({ weeks, perWeek, goal, stronger }: { weeks: SetWeek[]; perWeek: number; goal: number; /** Apparaten met een krachtmeting, tegenover drie maanden geleden. */ stronger: { up: number; of: number } }) {
  const any = weeks.some((w) => w.sets);
  return (
    <Tile href="/analyse?deel=kracht" title="Kracht" value={any ? dec(setsPerWeek(weeks)) : null} unit={any ? "sets per week" : "Nog geen sets in vier weken"} caption={any ? `Laatste ${weeks.length} weken` : undefined}
      kpis={[{ label: "Keer per week", value: `${dec(perWeek)} van ${goal}`, good: perWeek >= goal }, ...(stronger.of ? [{ label: "Sterker op", value: `${stronger.up} ${stronger.up === 1 ? "apparaat" : "apparaten"}` }] : [])]}>
      {any && <Bars text={`Sets per week, van oud naar nieuw: ${weeks.map((w) => w.sets).join(", ")}`} items={weeks.map((w) => ({ key: w.to, value: w.sets, color: "var(--c-strength)", top: String(w.sets) }))} />}
    </Tile>
  );
}

export type Minutes = { now: number; weeks: { from: string; to: string; minutes: number }[] };
/** Conditie: minuten per week tegenover je doel, hoe vaak, en je VO2 max zodra er genoeg loops zijn. */
export function FitnessTile({ minutes, target, line, runs, perWeek, goal }: { minutes: Minutes; /** Minuten cardio per week. */ target: number; line: FitnessPoint[]; runs: { count: number; enough: boolean }; perWeek: number; goal: number }) {
  const any = minutes.weeks.some((w) => w.minutes), vo2 = runs.enough ? line.at(-1) : undefined;
  return (
    <Tile href="/analyse?deel=cardio" title="Conditie" value={any ? dec(minutes.now) : null} unit={any ? "min cardio per week" : "Nog geen cardio in acht weken"} caption={any ? `Laatste 8 weken, doel ${target}` : undefined}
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
  return <svg viewBox={`0 0 ${W} ${HIGH}`} role="img" aria-label={`Van ${dec(line[0].value)} naar ${dec(line.at(-1)!.value)} kg`} className="w-full"><polyline points={line.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(line.length - 1)} cy={y(line.at(-1)!.value)} r="3.5" fill="var(--accent)" /></svg>;
}
/** Lichaam: je gewicht en waar het uit bestaat. Een verschil staat er pas bij als er genoeg tijd tussen de metingen zit. */
export function BodyTile({ last, line, rows, today }: { last: { date: string; value: number } | undefined; /** Het gemiddelde over zeven dagen. */ line: { date: string; value: number }[]; rows: BodyRow[]; today: string }) {
  const muscle = rows.find((r) => r.id === "muscle"), fat = rows.find((r) => r.id === "fat");
  return (
    <Tile href="/analyse?deel=gewicht" title="Lichaam" value={last ? dec(last.value) : null} unit={last ? `kg, ${dateRelative(last.date, today).toLowerCase()}` : "Nog geen meting"} caption={line.length > 1 ? `Gewicht, ${line.length} metingen` : undefined}
      kpis={[...(muscle ? [{ label: "Spier", value: `${dec(muscle.now)} kg` }] : []), ...(fat ? [{ label: "Vet", value: `${dec(fat.now)}%` }] : [])]}>
      {line.length > 1 && <Line line={line} />}
    </Tile>
  );
}

/** Voeding: eiwit per dag tegenover je doel. Een dag die niet af is ingevuld blijft grijs. */
export function ProteinTile({ trend, goal, top }: { trend: ProteinTrend; goal: number; top: number }) {
  const week = trend.days.slice(-7), any = week.some((d) => d.grams);
  return (
    <Tile href="/analyse?deel=voeding" title="Voeding" value={trend.perDay === null ? null : dec(trend.perDay)} unit={trend.perDay !== null ? "g eiwit per dag" : any ? "Nog geen volle dag ingevuld" : "Nog niets ingevuld deze week"} caption={any ? "Laatste 7 dagen" : undefined}
      kpis={[...(any ? [{ label: "Doel gehaald", value: `${trend.met} van 7` }] : []), { label: "Doel", value: `${goal} tot ${top} g` }]}>
      {any && <Bars goal={goal} text={`Gram eiwit per dag: ${week.map((d) => `${weekdayShort(d.date)} ${d.grams}`).join(", ")}. Doel ${goal}`} items={week.map((d) => ({ key: d.date, value: d.grams, color: d.grams >= d.goal ? "var(--good)" : d.full ? "var(--enough-low)" : "var(--enough-none)", label: weekdayShort(d.date) }))} />}
    </Tile>
  );
}

const SPARK_W = 340, H = 80, GAP = 8;
/** Het verloop met een doellijn, voor de coach. */
export function Spark({ line, target, label = `Doel ${dec(target ?? 0)}` }: { line: FitnessPoint[]; target: number | null; label?: string }) {
  const t = line.map((p) => Date.parse(p.date)), all = [...line.map((p) => p.value), ...(target ? [target] : [])], lo = Math.min(...all), hi = Math.max(...all), long = t.at(-1)! - t[0] || 1, high = hi - lo || 1;
  const x = (n: number) => GAP + ((n - t[0]) / long) * (SPARK_W - 2 * GAP), y = (v: number) => H - GAP - ((v - lo) / high) * (H - 2 * GAP - (target ? 12 : 0));
  return (
    <svg viewBox={`0 0 ${SPARK_W} ${H}`} role="img" aria-label={`Van ${dec(line[0].value)} naar ${dec(line.at(-1)!.value)}${target ? `, ${label.toLowerCase()}` : ""}`} className="mt-2 w-full">
      {target && <><line x1="0" x2={SPARK_W} y1={y(target)} y2={y(target)} stroke="var(--fg-2)" strokeDasharray="5 4" /><text x={SPARK_W} y={y(target) - 6} textAnchor="end" fontSize="12" fill="var(--fg-2)">{label}</text></>}
      <polyline points={line.map((p, i) => `${x(t[i])},${y(p.value)}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(t.at(-1)!)} cy={y(line.at(-1)!.value)} r="4.5" fill="var(--accent)" />
    </svg>
  );
}
