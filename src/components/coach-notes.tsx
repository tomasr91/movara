import { ChevronDown } from "lucide-react";
import type { Notes } from "@/lib/domain/coach-notes";
import { cn } from "@/lib/cn";
import { dateShort } from "@/lib/format";
import { Card, Section } from "./ui";

/** De bevindingen van de coach: een kop en een beeld, de uitleg en wat je ermee doet achter een tik. */
export const CoachNotes = ({ notes }: { notes: Notes }) => (
  <Section title="Wat me opvalt" sub={`Bekeken op ${dateShort(notes.on)}`}>
    <div className="space-y-3">{notes.items.map((x) => { const top = Math.max(...x.bars.map((b) => b.n), 0) || 1; return (
      <Card key={x.key} data-testid="opvallend">
        <div className="flex gap-3"><span aria-hidden className={cn("mt-2 size-2.5 shrink-0 rounded-full", x.tone === "attention" ? "bg-enough-low" : x.tone === "positive" ? "bg-good" : "bg-fg-3")} /><div className="min-w-0"><p className="text-sm text-fg-2">{x.topic}</p><h3 className="text-lg font-semibold leading-snug">{x.title}</h3></div></div>
        {x.bars.length > 0 && <div className="mt-4">
          <ul className="space-y-3">{x.bars.map((b, i) => <li key={b.label + i}><span className="flex items-baseline justify-between gap-3 text-sm"><span className="text-fg-2">{b.label}</span><span className="figure">{b.value}</span></span><span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px] bg-accent" style={{ width: `${(b.n / top) * 100}%` }} /></span></li>)}</ul>
          {x.measure && <p className="mt-2 text-sm text-fg-2">{x.measure}</p>}
        </div>}
        <details className="group -mb-2 mt-4 border-t">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">Wat je ermee doet<ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
          <p className="font-medium">{x.step}</p><p className="mb-3 mt-2 text-fg-2">{x.observation}</p>
        </details>
      </Card>); })}</div>
  </Section>
);
