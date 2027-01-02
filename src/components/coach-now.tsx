import { ChevronDown, Lightbulb } from "lucide-react";
import { useEffect, useState } from "react";
import { nowNote, type Notes } from "@/lib/domain/coach-notes";
import { dateShort } from "@/lib/format";
import { Sheet } from "./client";
import { NoteDot, NoteMore } from "./coach-notes";

/**
 * De coach voor deze week. Het advies van nu staat meteen op Home, in de rij met Gym en Hardlopen zodat het geen hoogte kost. Een tik
 * schuift een laag venster omhoog met alle tips. Het heeft een eigen stap in de geschiedenis, zodat de terugknop van Android het sluit.
 */
export function CoachNow({ notes, today }: { notes: Notes | null; today: string }) {
  const [open, set] = useState(false), first = notes && nowNote(notes.items, today), items = notes?.items ?? [], list = first ? [first, ...items.filter((x) => x !== first)] : items;
  useEffect(() => { if (!open) return; const shut = () => set(false); addEventListener("popstate", shut); return () => removeEventListener("popstate", shut); }, [open]);
  const show = () => { history.replaceState({ ...history.state, y: scrollY }, ""); history.pushState({ y: scrollY }, ""); set(true); };
  return (
    <>
      <button type="button" onClick={show} data-testid="coach-nu" className="flex h-14 min-w-0 items-center gap-2 rounded-[10px] border px-2.5 text-left" style={{ background: "color-mix(in srgb, var(--c-other) 8%, var(--card))", borderColor: "color-mix(in srgb, var(--c-other) 22%, var(--card))" }}>
        <Lightbulb aria-hidden className="size-5 shrink-0" strokeWidth={1.75} style={{ color: "var(--c-other)" }} /><span className="sr-only">Coach: </span><span className="line-clamp-2 min-w-0 text-sm font-medium leading-snug">{first?.now ?? "Tips van de coach"}</span>
      </button>
      <Sheet low open={open} onOpenChange={(o) => { if (!o) history.back(); }} title="Coach" description={notes ? `Bekeken op ${dateShort(notes.on)}` : undefined}>
        {list.length === 0 ? <p className="text-fg-2">Na je volgende training staan hier je tips.</p> : <div className="-mx-5 divide-y border-t">{list.map((x) => (
          <details key={x.key} name="tip" data-testid="tip" className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-2.5 hover:bg-raised [&::-webkit-details-marker]:hidden"><NoteDot x={x} /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{x.now || x.title}</span>{x.now && <span className="block text-sm text-fg-2">{x.title}</span>}</span><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
            <div className="space-y-3 px-5 pb-4 pl-[2.625rem]"><NoteMore x={x} /></div>
          </details>))}</div>}
      </Sheet>
    </>
  );
}
