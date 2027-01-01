import { ChevronDown } from "lucide-react";
import type { Notes } from "@/lib/domain/coach-notes";
import { cn } from "@/lib/cn";
import { dateShort } from "@/lib/format";
import { Rows, Section } from "./ui";

/** De bevindingen van de coach: één regel per punt. Een tik toont wat je ermee doet, het beeld en de uitleg, en klapt het vorige punt dicht. */
export const CoachNotes = ({ notes }: { notes: Notes }) => (
  <Section title="Wat me opvalt" sub={`Bekeken op ${dateShort(notes.on)}`}>
    <Rows>{notes.items.map((x) => { const top = Math.max(...x.bars.map((b) => b.n), 0) || 1; return (
      <details key={x.key} name="opvallend" data-testid="opvallend" className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-raised [&::-webkit-details-marker]:hidden"><span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", x.tone === "attention" ? "bg-enough-low" : x.tone === "positive" ? "bg-good" : "bg-fg-3")} /><h3 className="min-w-0 flex-1 font-medium leading-snug">{x.title}</h3><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
        <div className="space-y-3 px-4 pb-4 pl-[2.375rem]">
          <p className="font-medium">{x.step}</p>
          {x.bars.length > 0 && <div>{x.measure && <p className="mb-2 text-sm text-fg-2">{x.measure}</p>}
            <ul className="space-y-2">{x.bars.map((b, i) => <li key={b.label + i}><span className="flex items-baseline justify-between gap-3 text-sm"><span className="text-fg-2">{b.label}</span><span className="figure">{b.value}</span></span><span aria-hidden className="mt-0.5 block h-2 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px] bg-accent" style={{ width: `${(b.n / top) * 100}%` }} /></span></li>)}</ul></div>}
          <p className="text-sm text-fg-2">{x.observation}</p>
        </div>
      </details>); })}</Rows>
  </Section>
);
