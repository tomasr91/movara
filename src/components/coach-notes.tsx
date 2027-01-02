import { ChevronDown, ChevronRight, Lightbulb } from "lucide-react";
import Link from "~/link";
import { noteOfDay, type Note, type Notes } from "@/lib/domain/coach-notes";
import { cn } from "@/lib/cn";
import { dateShort } from "@/lib/format";
import { Rows, Section } from "./ui";

/** De weg naar de lange termijn, bovenaan Analyse. Bewust geen rood of oranje, want dat leest als een fout: hoeveel er opvalt, met elke dag een ander punt als voorproefje. */
export const CoachCard = ({ notes, today }: { notes: Notes | null; today: string }) => (
  <Link href="/coach" data-testid="coach" className="mb-3 flex items-center gap-3 rounded-2xl border px-3.5 py-2.5" style={{ background: "color-mix(in srgb, var(--c-other) 8%, var(--card))", borderColor: "color-mix(in srgb, var(--c-other) 22%, var(--card))" }}>
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: "color-mix(in srgb, var(--c-other) 18%, var(--card))", color: "var(--c-other)" }}><Lightbulb className="size-5" strokeWidth={1.75} /></span>
    <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><h2 className="text-base leading-snug">Coach</h2>{notes && <span className="text-sm text-fg-2">{notes.items.length} {notes.items.length === 1 ? "punt" : "punten"}</span>}</span><span className="block truncate text-sm text-fg-2">{notes ? noteOfDay(notes.items, today)!.title : "Komt na een paar weken trainen"}</span></span>
    <ChevronRight aria-hidden className="-mr-1 size-4 shrink-0 text-fg-3" strokeWidth={1.75} />
  </Link>
);

/** Wat er achter een punt zit: wat je ermee doet, het beeld en de uitleg. */
export function NoteMore({ x }: { x: Note }) {
  const top = Math.max(...x.bars.map((b) => b.n), 0) || 1;
  return <>
    <p className="font-medium">{x.step}</p>
    {x.bars.length > 0 && <div>{x.measure && <p className="mb-2 text-sm text-fg-2">{x.measure}</p>}
      <ul className="space-y-2">{x.bars.map((b, i) => <li key={b.label + i}><span className="flex items-baseline justify-between gap-3 text-sm"><span className="text-fg-2">{b.label}</span><span className="figure">{b.value}</span></span><span aria-hidden className="mt-0.5 block h-2 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px] bg-accent" style={{ width: `${(b.n / top) * 100}%` }} /></span></li>)}</ul></div>}
    <p className="text-sm text-fg-2">{x.observation}</p>
  </>;
}
export const NoteDot = ({ x }: { x: Note }) => <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", x.tone === "attention" ? "bg-enough-low" : x.tone === "positive" ? "bg-good" : "bg-fg-3")} />;

/** De bevindingen voor de lange termijn: één regel per punt. Een tik toont de rest en klapt het vorige punt dicht. */
export const CoachNotes = ({ notes }: { notes: Notes }) => (
  <Section title="Wat me opvalt" sub={`Bekeken op ${dateShort(notes.on)}`}>
    <Rows>{notes.items.map((x) => (
      <details key={x.key} name="opvallend" data-testid="opvallend" className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-raised [&::-webkit-details-marker]:hidden"><NoteDot x={x} /><h3 className="min-w-0 flex-1 font-medium leading-snug">{x.title}</h3><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
        <div className="space-y-3 px-4 pb-4 pl-[2.375rem]"><NoteMore x={x} /></div>
      </details>))}</Rows>
  </Section>
);
