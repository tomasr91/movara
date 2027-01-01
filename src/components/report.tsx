import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, ChevronRight, CircleCheck, Dumbbell, Equal, Eye, HeartPulse, Medal, Repeat2, Route, TrendingDown, TrendingUp, Undo2, type LucideIcon } from "lucide-react";
import type { Fact } from "@/lib/domain/fact";
import type { CardioView, Effort, LiftRow, NextStep, StrengthView, Trend } from "@/lib/domain/report-view";
import type { NoteKind, ReportNote } from "@/lib/domain/report-notes";
import type { SportTip } from "@/lib/domain/sport-tip";
import { cn } from "@/lib/cn";
import { clock, duration, kg } from "@/lib/format";
import { ChartCard, PaceBars } from "./charts";
import { Sheet } from "./client";
import { SportIcon } from "./icons";
import { MachineIcon, MachineMotion } from "./machine-picture";
import { Card, Rows } from "./ui";

const TREND: Record<Trend, { color: string; text: string; label: string }> = {
  up: { color: "var(--good)", text: "text-good", label: "vooruit" }, same: { color: "var(--enough-none)", text: "text-fg-3", label: "gelijk" }, down: { color: "var(--enough-low)", text: "text-warn", label: "minder" }, new: { color: "var(--enough-none)", text: "text-fg-3", label: "nieuw" },
};
const EFFORT: Record<Effort["key"], string> = { easy: "color-mix(in oklab, var(--c-run) 35%, var(--card))", firm: "color-mix(in oklab, var(--c-run) 70%, var(--card))", hard: "color-mix(in oklab, var(--c-run) 85%, var(--fg))" };

/** Ring van losse stukken, elk zo lang als zijn aandeel. */
export function Ring({ parts, label, children }: { parts: { size: number; color: string }[]; label: string; children: React.ReactNode }) {
  const list = parts.filter((p) => p.size > 0), total = list.reduce((n, p) => n + p.size, 0), r = 43, round = 2 * Math.PI * r, gap = list.length > 1 ? 4 : 0;
  const arcs = list.map((p, i) => ({ ...p, from: (list.slice(0, i).reduce((n, x) => n + x.size, 0) / total) * round, long: Math.max(1, (p.size / total) * round - gap) }));
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={label}>{arcs.map((a, i) => <circle key={i} cx="50" cy="50" r={r} fill="none" stroke={a.color} strokeWidth="10" strokeDasharray={`${a.long} ${round}`} strokeDashoffset={-a.from - gap / 2} />)}</svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  );
}
const Key = ({ color, children }: { color: string; children: React.ReactNode }) => <li className="flex items-center gap-2"><span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />{children}</li>;

const FACT: Record<Fact["key"], LucideIcon> = { count: Medal, strength: Dumbbell, run: Route, back: Undo2, weekday: CalendarDays };
/** Eén regel boven het verslag, alleen als er iets bijzonders was. */
export function FactLine({ fact }: { fact: Fact }) {
  const Icon = FACT[fact.key];
  return <p data-testid="feitje" className="flex items-center gap-2.5 rounded-2xl border bg-card px-4 py-2.5 font-medium"><Icon aria-hidden className="size-[18px] shrink-0 text-accent-text" strokeWidth={2} />{fact.text}</p>;
}

const NOTE: Record<NoteKind, { Icon: LucideIcon; color: string; label: string }> = { record: { Icon: Medal, color: "text-accent-text", label: "Record" }, better: { Icon: TrendingUp, color: "text-good", label: "Beter" }, worse: { Icon: TrendingDown, color: "text-warn", label: "Minder" }, notable: { Icon: Eye, color: "text-fg-2", label: "Opvallend" } };
/** Wat Claude opviel aan deze training, één regel per punt. De uitleg staat achter een tik. Claude schrijft dit na de training, zie docs/INTEGRATIES.md. */
export const ReportNotes = ({ items }: { items: ReportNote[] }) => items.length > 0 && (
  <section aria-label="Wat me opvalt"><h2 className="mb-2 text-sm font-medium text-fg-2">Wat me opvalt</h2><Rows>{items.map((x) => { const { Icon, color, label } = NOTE[x.kind]; return (
    <details key={x.key} name="verslagpunt" data-testid="verslagpunt" className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-raised [&::-webkit-details-marker]:hidden"><Icon role="img" aria-label={label} strokeWidth={2} className={cn("size-[18px] shrink-0", color)} /><h3 className="min-w-0 flex-1 font-medium leading-snug">{x.title}</h3><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
      <p className="px-4 pb-4 pl-[2.875rem] text-sm text-fg-2">{x.text}</p>
    </details>); })}</Rows></section>
);

/** Een gelukte tip als klein vinkje. De tekst staat achter een tik. */
function Won({ tips }: { tips: SportTip[] }) {
  return tips.length > 0 && <Sheet title="Tip gelukt" trigger={<button type="button" className="-mb-2 flex min-h-10 items-center gap-1.5 text-sm font-medium text-good"><CircleCheck className="size-[18px]" strokeWidth={2} />Tip gelukt</button>}><ul className="space-y-4">{tips.map((t) => <li key={t.key}><p className="font-semibold">{t.title}</p><p className="mt-1 text-fg-2">{t.why} {t.step}</p></li>)}</ul></Sheet>;
}

export function StrengthReport({ v, won }: { v: StrengthView; won: SportTip[] }) {
  const counts = ([["up", v.up], ["same", v.same], ["down", v.down]] as const).filter(([, n]) => n), Icon = v.up ? ArrowUp : v.down ? ArrowDown : Equal, main = v.up ? "up" : v.down ? "down" : "same", fresh = !counts.length, order: Trend[] = ["up", "same", "down", "new"];
  return (
    <Card className="overflow-hidden p-0 sm:p-0">
      <div className="flex items-center gap-5 px-4 py-3.5">
        <Ring label={`${v.verdict}. ${counts.map(([t, n]) => `${n} ${TREND[t].label}`).join(", ")}`} parts={order.flatMap((t) => v.rows.filter((r) => r.trend === t).map(() => ({ size: 1, color: TREND[t].color })))}>
          <span className="figure flex items-center justify-center text-4xl leading-none">{!fresh && <Icon aria-hidden className={cn("-ml-1.5 size-6", TREND[main].text)} strokeWidth={2.75} />}{fresh ? v.rows.length : v[main]}</span>
        </Ring>
        <div className="min-w-0"><h2 className="text-lg leading-snug">{v.verdict}</h2><p className="mt-0.5 text-sm text-fg-2">{v.sets} {v.sets === 1 ? "set" : "sets"} op {v.rows.length} {v.rows.length === 1 ? "apparaat" : "apparaten"}</p>
          {counts.length > 0 && <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">{counts.map(([t, n]) => <Key key={t} color={TREND[t].color}>{n} {TREND[t].label}</Key>)}</ul>}<Won tips={won} /></div>
      </div>
      <ul className="divide-y border-t">{v.rows.map((r) => <Lift key={r.slug} r={r} />)}</ul>
    </Card>
  );
}
/** Uitslag tot 15%, zodat een gewone stap goed te zien is. */
const FULL = 0.15;
/** Het midden is de vorige keer. Naar rechts is sterker, naar links minder. */
function Lift({ r }: { r: LiftRow }) {
  const wide = Math.min(1, Math.abs(r.change) / FULL) * 50, moved = r.trend === "up" || r.trend === "down";
  return (
    <li data-testid="verslag-rij" className="grid grid-cols-[2.25rem_minmax(0,1fr)_5.5rem_4.25rem] items-center gap-x-2.5 px-4 py-[3px]">
      <MachineIcon slug={r.slug} className="size-[34px]" />
      <span className="min-w-0"><span className="block truncate text-sm font-semibold leading-tight">{r.name}</span><span className="block text-2xs tabular-nums text-fg-2">{r.sets > 1 && `${r.sets} sets, `}{r.reps} × {r.weight ? kg(r.weight) : "eigen gewicht"}</span></span>
      <span aria-hidden className="relative h-2 rounded-full bg-track">
        {moved && <span className="absolute inset-y-0" style={{ background: TREND[r.trend].color, width: `${wide}%`, ...(r.change > 0 ? { left: "50%", borderRadius: "0 4px 4px 0" } : { right: "50%", borderRadius: "4px 0 0 4px" }) }} />}
        <span className={cn("absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full", moved ? "h-3.5 w-0.5 bg-fg-2" : "size-2.5 bg-fg-3")} />
      </span>
      <span className={cn("figure text-right text-sm", moved ? TREND[r.trend].text : "font-normal text-fg-3")}>{r.delta ?? TREND[r.trend].label}</span>
    </li>
  );
}

export function CardioReport({ v, won }: { v: CardioView; won: SportTip[] }) {
  // Zonder hartslag blijft er weinig te tekenen: dan past alles op één regel.
  if (!v.effort.length && !v.splits.length && !v.gpsOff && !won.length) return (
    <Card className="flex items-center gap-3 px-4 py-3 sm:px-4 sm:py-3"><SportIcon icon={v.icon} category={v.category} /><h2 className="min-w-0 flex-1 text-base leading-snug">{v.verdict}</h2>
      <dl className="flex gap-4 text-right">{[{ label: "Tijd", value: duration(v.seconds) }, ...v.stats.slice(0, 2)].map((s) => <div key={s.label}><dt className="text-2xs text-fg-2">{s.label}</dt><dd className="figure whitespace-nowrap text-sm">{s.value}</dd></div>)}</dl></Card>
  );
  const minutes = Math.round(v.seconds / 60), avg = v.splits.reduce((n, s) => n + s.pace, 0) / (v.splits.length || 1);
  return (
    <div className="space-y-3">
      <Card className="p-0 sm:p-0">
        <div className="flex items-center gap-5 px-4 py-3.5">
          {v.effort.length ? <Ring label={v.effort.map((e) => `${e.label} ${duration(e.seconds)}`).join(", ")} parts={v.effort.map((e) => ({ size: e.seconds, color: EFFORT[e.key] }))}><span className="figure text-[1.75rem] leading-none">{minutes < 100 ? minutes : duration(v.seconds).replace(" u", "")}</span><span className="mt-0.5 text-2xs text-fg-2">{minutes < 100 ? "minuten" : "uur"}</span></Ring>
            : <SportIcon icon={v.icon} category={v.category} />}
          <div className="min-w-0 flex-1"><h2 className="text-lg leading-snug">{v.verdict}</h2>
            {v.effort.length ? <ul className="mt-2 space-y-1 text-sm">{v.effort.map((e) => <Key key={e.key} color={EFFORT[e.key]}><span className="flex-1">{e.label}</span><span className="figure font-medium">{duration(e.seconds)}</span></Key>)}</ul> : <p className="text-sm text-fg-2">{duration(v.seconds)}</p>}<Won tips={won} /></div>
        </div>
        {v.stats.length > 0 && <dl className="flex divide-x border-t py-3 text-center">{v.stats.map((s) => <div key={s.label} className="min-w-0 flex-1 px-1"><dt className="text-2xs text-fg-2">{s.label}</dt><dd><span className="figure block text-lg leading-tight">{s.value}</span>{s.delta && <span className={cn("block text-2xs font-medium", s.better ? "text-good" : "text-fg-2")}>{s.delta}</span>}</dd></div>)}</dl>}
        {v.gpsOff && <p className="border-t px-4 py-2.5 text-sm text-fg-2">Geen afstand en tempo, de gps werkte niet goed.</p>}
      </Card>
      {v.splits.length > 0 && <ChartCard title="Tempo per kilometer" sub={`Omhoog is sneller, de lijn is ${clock(avg)}`} table={{ head: ["Kilometer", "Tempo"], rows: v.splits.map((s) => [s.km, clock(s.pace)]) }}><PaceBars data={v.splits} /></ChartCard>}
    </div>
  );
}

const MOVE: Record<NextStep["move"], LucideIcon> = { lighter: ArrowDown, heavier: ArrowUp, more_sets: Repeat2, same: Equal, cardio: HeartPulse };
const Badge = ({ move }: { move: NextStep["move"] }) => { const Icon = MOVE[move]; return <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text"><Icon className="size-4" strokeWidth={2.25} /></span>; };
/** Voor de volgende keer: per blokje één ding. Een tik geeft de uitleg en de beweging. Een tip zonder getal krijgt een hele regel. */
export function NextSteps({ items }: { items: NextStep[] }) {
  const blocks = items.filter((s) => s.value), lines = items.filter((s) => !s.value);
  const step = (s: NextStep, trigger: React.ReactNode) => <Sheet key={s.key} title={s.title} trigger={trigger}>{s.step && <p className="font-medium">{s.step}</p>}<p className="mb-4 mt-1 text-fg-2">{s.why}</p>{s.slug && <MachineMotion slug={s.slug} />}</Sheet>;
  return items.length > 0 && (
    <section aria-label="Volgende keer" className="space-y-2"><h2 className="text-sm font-medium text-fg-2">Volgende keer</h2>
      {blocks.length > 0 && <div className="flex gap-2">{blocks.map((s) => step(s, <button type="button" data-testid="volgende" className="min-w-0 flex-1 rounded-2xl border bg-card px-3 py-2.5 text-left hover:bg-raised">
        <span className="mb-1 flex items-center justify-between"><Badge move={s.move} />{s.slug && <MachineIcon slug={s.slug} className="size-8" />}</span>
        <span className="figure block whitespace-nowrap leading-tight">{s.value}</span><span className="block truncate text-2xs text-fg-2">{s.title}</span><span className="block truncate text-2xs text-fg-3">{s.was}</span></button>))}</div>}
      {lines.map((s) => step(s, <button type="button" data-testid="volgende" className="flex min-h-12 w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 text-left hover:bg-raised"><Badge move={s.move} /><span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{s.title}</span><ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" /></button>))}
    </section>
  );
}
