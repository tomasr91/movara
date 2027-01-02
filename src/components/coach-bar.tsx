import { useEffect, useRef, useState } from "react";
import { nowNote, type Notes } from "@/lib/domain/coach-notes";
import { cn } from "@/lib/cn";
import { NoteMore } from "./coach-notes";

/**
 * De coach voor deze week: een balk boven het menu op Home, met één tip tegelijk. Opzij vegen geeft de volgende. Een tik laat de balk
 * omhoog groeien met de uitleg van die tip. Dat is een eigen stap in de geschiedenis, zodat de terugknop van Android hem weer inklapt.
 */
export function CoachBar({ notes, today }: { notes: Notes | null; today: string }) {
  const [open, set] = useState(false), [at, setAt] = useState(0), reel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const shut = () => set(false); addEventListener("popstate", shut); return () => removeEventListener("popstate", shut); }, [open]);
  const first = notes && nowNote(notes.items, today), items = notes?.items ?? [], list = first ? [first, ...items.filter((x) => x !== first)] : items, now = list[Math.min(at, list.length - 1)];
  if (!now) return null;
  const toggle = () => { if (open) return history.back(); history.replaceState({ ...history.state, y: scrollY }, ""); history.pushState({ y: scrollY }, ""); set(true); };
  return (
    <>
      {/* Met de lucht onder elke pagina erbij houdt dit de balk vrij van de laatste kaart. */}
      <div aria-hidden className="h-12" />
      {open && <button type="button" aria-label="Uitleg sluiten" onClick={toggle} className="fixed inset-0 z-30 cursor-default" />}
      <section aria-label="Tips van de coach" data-testid="coach-balk" className="tegenkleur fixed inset-x-2 bottom-[calc(67px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl overflow-hidden rounded-[14px] bg-card text-fg shadow-[0_4px_20px_rgb(0_0_0/0.18)] lg:bottom-6 lg:left-60">
        <div ref={reel} onScroll={(e) => { const el = e.currentTarget; setAt(Math.round(el.scrollLeft / el.clientWidth)); }} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
          {list.map((x, i) => (
            <button key={x.key} type="button" data-testid="tip" aria-expanded={open && x === now} onClick={toggle} className="w-full shrink-0 snap-start snap-always px-4 py-2 text-left outline-offset-[-4px]">
              <span className="block truncate font-semibold leading-snug">{x.now || x.title}</span>
              <span className="block truncate text-[13px] leading-snug text-fg-2" style={{ paddingRight: list.length > 1 ? list.length * 9 + 8 : 0 }}>{x.now ? x.title : x.step}</span>
              <span className="sr-only">Tip {i + 1} van {list.length}</span>
            </button>))}
        </div>
        {list.length > 1 && <div aria-hidden className="pointer-events-none absolute right-4 top-[34px] flex gap-1">{list.map((x) => <span key={x.key} className={cn("size-[5px] rounded-full", x === now ? "bg-fg" : "bg-line-strong")} />)}</div>}
        {open && <div data-testid="uitleg" className="max-h-[40dvh] space-y-3 overflow-y-auto overscroll-contain border-t px-4 py-3 animate-[fade-in_180ms_var(--ease-out)]"><NoteMore x={now} /></div>}
      </section>
    </>
  );
}
