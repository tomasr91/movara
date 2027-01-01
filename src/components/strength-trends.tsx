"use client";
import { muscleNames } from "@/lib/domain/aims";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { armWord, type StrengthRows } from "@/lib/domain/arm-strength";
import { SAME, type StrengthTrend } from "@/lib/domain/strength-tests";
import { dateShort, dec, pct } from "@/lib/format";
import { ChartCard, Trend } from "./charts";
import { Card } from "./ui";

const change = (c: number | null) => (c === null ? "–" : Math.abs(c) < SAME ? "Gelijk" : pct(c));

/** Eén oefening: naam, balk vanuit het midden en het verschil. Zonder metingen valt er niets open te klappen. */
function Row({ name, t, word, top, open, toggle, fromSets }: { name: string; t: StrengthTrend | null; word: string; top: number; open: boolean; toggle: (id: string) => void; /** Uit je sets berekend, niet gemeten. */ fromSets?: boolean }) {
  const c = t?.change ?? 0, same = Math.abs(c) < SAME, grid = "-mx-2 grid min-h-10 w-[calc(100%+1rem)] grid-cols-[8.25rem_1fr_4.25rem] items-center gap-3 rounded-[10px] px-2 text-left";
  const line = <><span className={cn("truncate font-medium", !t && "text-fg-2")}>{name}</span>
    <span aria-hidden className="relative h-2.5 overflow-hidden rounded-[4px] bg-track">{!same && <span className="absolute inset-y-0 rounded-[4px]" style={{ [c > 0 ? "left" : "right"]: "50%", width: `${(Math.abs(c) / top) * 50}%`, background: c > 0 ? "var(--good)" : "var(--enough-low)" }} />}<span className="absolute inset-y-0 left-1/2 w-px bg-fg-3" /></span>
    <span className={cn("figure whitespace-nowrap text-right", same && "text-fg-2")}>{word}</span></>;
  if (!t) return <li className={grid}>{line}</li>;
  const sub = fromSets ? `Geschat uit je sets: het meeste dat je één keer kunt${t.change === null ? ". Na twee weken zie je hier het verschil" : ""}` : `Het meeste dat je één keer kunt${t.stalledWeeks ? `. Je beste was ${dec(t.best.value, 0)} kg op ${dateShort(t.best.date)}` : ""}`, digits = fromSets ? 1 : 0;
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => toggle(t.id)} className={cn(grid, "hover:bg-raised")}>{line}</button>
      {open && <ChartCard className="mb-3 border-0 bg-transparent p-0 pt-2 shadow-none" title={`${dec(t.now, digits)} kg`} sub={sub} table={{ head: ["Datum", "Kracht"], rows: [...t.points].reverse().map((p) => [dateShort(p.date), `${dec(p.value, digits)} kg`]) }}>{t.points.length > 1 && <Trend data={t.points} unit="kg" height={180} valueLabel="Kracht" />}</ChartCard>}
    </li>
  );
}

/** Eerst je armen en schouders, dan per apparaat hoeveel sterker je bent dan ongeveer drie maanden geleden, met het midden als gelijk. Een tik toont het verloop. */
export function StrengthTrends({ rows }: { rows: StrengthRows }) {
  const [open, setOpen] = useState<string | null>(null), toggle = (id: string) => setOpen(open === id ? null : id), all = [...rows.arms.flatMap((a) => a.trend ?? []), ...rows.machines], top = Math.max(0.08, ...all.map((t) => Math.abs(t.change ?? 0)));
  return (
    <Card>
      {rows.arms.length > 0 && <div className={cn(rows.machines.length > 0 && "mb-3 border-b pb-3")}><h2 className="mb-1.5 text-base first-letter:uppercase">{muscleNames(rows.arms.map((a) => a.muscle))}</h2>
        <ul>{rows.arms.map((a) => <Row key={a.muscle} name={a.name} t={a.trend} word={armWord(a, pct)} top={top} open={open === a.trend?.id} toggle={toggle} fromSets={a.fromSets} />)}</ul></div>}
      {rows.machines.length > 0 && <><h2 className="text-base">Sterker per apparaat</h2><p className="mb-1.5 text-sm text-fg-2">Vergeleken met 3 maanden geleden</p>
        <ul>{rows.machines.map((t) => <Row key={t.id} name={t.name} t={t} word={change(t.change)} top={top} open={open === t.id} toggle={toggle} />)}</ul></>}
    </Card>
  );
}
