import { useEffect, useRef, useState } from "react";
import { nowNote, type Note, type Notes } from "@/lib/domain/coach-notes";
import { cn } from "@/lib/cn";

/** Wat er achter een punt zit: wat je ermee doet, het beeld en de uitleg. */
function NoteMore({ x }: { x: Note }) {
  const top = Math.max(...x.bars.map((b) => b.n), 0) || 1;
  return <>
    <p className="font-medium">{x.step}</p>
    {x.bars.length > 0 && <div>{x.measure && <p className="mb-2 text-sm text-fg-2">{x.measure}</p>}
      <ul className="space-y-2">{x.bars.map((b, i) => <li key={b.label + i}><span className="flex items-baseline justify-between gap-3 text-sm"><span className="text-fg-2">{b.label}</span><span className="figure">{b.value}</span></span><span aria-hidden className="mt-0.5 block h-2 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px] bg-accent" style={{ width: `${(b.n / top) * 100}%` }} /></span></li>)}</ul></div>}
    <p className="text-sm text-fg-2">{x.observation}</p>
  </>;
}

/**
 * De coach als balk met één tip tegelijk: op Home die voor deze week, op Analyse die voor de lange termijn. Opzij vegen geeft de volgende. Een tik vouwt
 * op dezelfde plek de uitleg van die tip open. Dat is een eigen stap in de geschiedenis, zodat de terugknop van Android hem weer inklapt.
 */
export function CoachBar({ notes, today, long }: { notes: Notes | null; today: string; /** De lange termijn heeft meer tips en langere regels, dus daar staan de puntjes eronder. */ long?: boolean }) {
  const [open, set] = useState(false), [at, setAt] = useState(0), reel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const shut = () => set(false); addEventListener("popstate", shut); return () => removeEventListener("popstate", shut); }, [open]);
  const first = notes && nowNote(notes.items, today), items = notes?.items ?? [], list = first ? [first, ...items.filter((x) => x !== first)] : items, now = list[Math.min(at, list.length - 1)];
  if (!now) return null;
  const toggle = () => { if (open) return history.back(); history.replaceState({ ...history.state, y: scrollY }, ""); history.pushState({ y: scrollY }, ""); set(true); };
  return (
    <section aria-label={long ? "Tips van de coach voor de lange termijn" : "Tips van de coach"} data-testid="coach-balk" className="relative mb-3 overflow-hidden rounded-2xl border" style={{ background: "color-mix(in srgb, var(--c-other) 8%, var(--card))", borderColor: "color-mix(in srgb, var(--c-other) 22%, var(--card))" }}>
        <div ref={reel} onScroll={(e) => { const el = e.currentTarget; setAt(Math.round(el.scrollLeft / el.clientWidth)); }} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
          {list.map((x, i) => (
            <button key={x.key} type="button" data-testid="tip" aria-expanded={open && x === now} onClick={toggle} className="w-full shrink-0 snap-start snap-always px-4 py-2 text-left outline-offset-[-4px]">
              <span className="block truncate font-semibold leading-snug">{x.now || x.title}</span>
              <span className="block truncate text-[13px] leading-snug text-fg-2" style={{ paddingRight: !long && list.length > 1 ? list.length * 9 + 8 : 0 }}>{x.now ? x.title : x.step}</span>
              <span className="sr-only">Tip {i + 1} van {list.length}</span>
            </button>))}
        </div>
        {list.length > 1 && <div aria-hidden className={cn("pointer-events-none flex gap-1", long ? "justify-center pb-2" : "absolute right-4 top-[34px]")}>{list.map((x) => <span key={x.key} className={cn("size-[5px] rounded-full", x !== now && "opacity-30")} style={{ background: "var(--c-other)" }} />)}</div>}
        {open && <div data-testid="uitleg" className="space-y-3 border-t px-4 py-3 animate-[fade-in_180ms_var(--ease-out)]"><NoteMore x={now} /></div>}
    </section>
  );
}
