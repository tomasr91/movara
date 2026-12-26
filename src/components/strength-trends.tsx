"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { SAME, type StrengthTrend } from "@/lib/domain/strength-tests";
import { dateShort, dec, pct } from "@/lib/format";
import { ChartCard, Trend } from "./charts";
import { Card } from "./ui";

const change = (c: number | null) => (c === null ? "–" : Math.abs(c) < SAME ? "Gelijk" : pct(c));

/** Per apparaat hoeveel sterker je bent dan ongeveer drie maanden geleden. Een tik toont het verloop. */
export function StrengthTrends({ items }: { items: StrengthTrend[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card className="mb-4">
      <h2 className="leading-snug">Sterker per apparaat</h2>
      <p className="text-sm text-fg-2">Vergeleken met 3 maanden geleden</p>
      <ul className="mt-3 divide-y">{items.map((t) => { const on = open === t.id; return (
        <li key={t.id}>
          <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : t.id)} className="grid min-h-12 w-full grid-cols-[1fr_auto_4rem_1.25rem] items-center gap-3 text-left">
            <span className="font-medium">{t.name}</span><span className="figure text-fg-2">{dec(t.now, 0)} kg</span>
            <span className={cn("figure text-right", (t.change === null || Math.abs(t.change) < SAME) && "text-fg-2")}>{change(t.change)}</span><ChevronDown aria-hidden className={cn("size-4 text-fg-3 transition-transform", on && "rotate-180")} />
          </button>
          {on && <ChartCard className="mb-3 border-0 bg-transparent p-0 shadow-none" title="Krachtmetingen" sub={t.stalledWeeks ? `Beste ${dec(t.best.value, 0)} kg op ${dateShort(t.best.date)}` : undefined} table={{ head: ["Datum", "Kracht"], rows: [...t.points].reverse().map((p) => [dateShort(p.date), `${dec(p.value, 0)} kg`]) }}><Trend data={t.points} unit="kg" height={180} valueLabel="Kracht" /></ChartCard>}
        </li>); })}</ul>
      <p className="mt-3 text-2xs text-fg-3">Uit de krachtmetingen van EGYM: het hoogste gewicht dat je één keer kunt. Een meting schommelt een paar procent.</p>
    </Card>
  );
}
