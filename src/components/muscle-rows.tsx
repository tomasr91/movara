import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { MuscleSource } from "@/lib/domain/muscle-attention";
import { dateShort, dec, duration } from "@/lib/format";
import { Sheet } from "./client";
import { EnoughBar } from "./enough";
import { SportIcon } from "./icons";
import { MachineIcon } from "./machine-picture";

type MuscleRow = { id: string; name: string; level: number; /** Sets per week, gemiddeld over vier weken. */ value: string; /** Hetzelfde voor de laatste zeven dagen. */ week: { level: number; value: string }; /** Hoeveel sets per week genoeg is. */ enough: number; /** Waar de balk van gemaakt is, in één regel. */ sum: string; sources: MuscleSource[] };
/** Spier, laatste zeven dagen, gemiddelde en wat genoeg is. */
export const MUSCLE_GRID = "grid grid-cols-[6.25rem_1fr_1fr_2.75rem] items-center gap-x-3";
const Amount = ({ level, value, label }: { level: number; value: string; label: string }) => <span className="grid grid-cols-[2rem_1fr] items-center gap-1.5"><span className="figure text-right"><span className="sr-only">{label} </span>{value}</span><EnoughBar level={level} /></span>;
const HOLD_MS = 300, MOVED = 10;
/** Hoe zwaar iets meetelt. Bij cardio is dat een schatting, dus in woorden. */
const share = (kind: MuscleSource["kind"], f: number) => kind === "strength" ? (f < 1 ? "telt half, werkt alleen mee" : null) : f >= 1 ? "werkt volop mee" : f >= 0.7 ? "werkt flink mee" : f >= 0.4 ? "werkt half mee" : "werkt een beetje mee";

/** Een balk per spier. Tikken of ingedrukt houden laat zien waar de waarde vandaan komt. */
export function MuscleRows({ rows }: { rows: MuscleRow[] }) {
  const [open, setOpen] = useState<MuscleRow | null>(null), timer = useRef<number | undefined>(undefined), from = useRef({ x: 0, y: 0 });
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const down = (e: PointerEvent, r: MuscleRow) => { from.current = { x: e.clientX, y: e.clientY }; stop(); timer.current = window.setTimeout(() => setOpen(r), HOLD_MS); };
  // Schuift je vinger weg, dan ben je aan het scrollen.
  const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > MOVED) stop(); };
  return (
    <>
      <ul>{rows.map((r) => <li key={r.id}>
        <button type="button" aria-haspopup="dialog" onClick={() => { stop(); setOpen(r); }} onPointerDown={(e) => down(e, r)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}
          className={`-mx-2 ${MUSCLE_GRID} min-h-9 w-[calc(100%+1rem)] select-none rounded-[10px] px-2 py-1.5 text-left [-webkit-touch-callout:none] hover:bg-raised active:bg-raised`}>
          <span className="font-medium">{r.name}</span><Amount {...r.week} label="7 dagen" /><Amount level={r.level} value={r.value} label="gemiddeld" /><span className="figure text-right text-fg-2"><span className="sr-only">genoeg is </span>{r.enough}</span>
        </button></li>)}</ul>
      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)} title={open?.name ?? ""} description={open?.sum}>
        <ul className="divide-y">{open?.sources.map((s) => { const note = share(s.kind, s.factor); return (
          <li key={s.id} data-testid="bron" className="flex gap-3 py-3">
            {s.kind === "strength" ? <MachineIcon slug={s.id} className="size-10 shrink-0" /> : <SportIcon icon={s.icon} category={s.category} />}
            <div className="min-w-0 flex-1"><p className="flex justify-between gap-3"><span className="font-medium">{s.name}</span><span className="figure shrink-0">{s.kind === "strength" ? `${s.total} ${s.total === 1 ? "set" : "sets"}` : duration(s.total)}</span></p>
              {note && <p className="text-sm text-fg-2 first-letter:uppercase">{note}</p>}
              <ul className="mt-1.5 flex flex-wrap gap-1.5">{s.days.map((d) => <li key={d.date} className="rounded-md bg-raised px-2 py-0.5 text-sm tabular-nums text-fg-2">{dateShort(d.date)} <span className="font-medium text-fg">{s.kind === "strength" ? `${dec(d.amount)}×` : duration(d.amount)}</span></li>)}</ul></div>
          </li>); })}</ul>
      </Sheet>
    </>
  );
}
