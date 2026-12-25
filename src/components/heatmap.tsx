"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { addDays, monthShort, weekStart } from "@/lib/domain/dates";
import { dateLong, duration } from "@/lib/format";

const LEVEL = [0, 30, 60, 100];
/** Jaarkalender: elke kolom een week. Scrolt op mobiel en opent bij vandaag. */
export function Heatmap({ today, days }: { today: string; days: { date: string; n: number; s: number }[] }) {
  const router = useRouter(), ref = useRef<HTMLDivElement>(null), by = new Map(days.map((d) => [d.date, d])), first = addDays(weekStart(today), -52 * 7);
  useEffect(() => { if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth; }, []);
  const bg = (s: number) => (s ? `color-mix(in oklab, var(--accent) ${[30, 52, 76, 100][LEVEL.filter((l) => s / 60 > l).length - 1]}%, var(--card))` : "var(--track)");
  return (
    <>
      <div ref={ref} className="scrollbar-none -mx-1 overflow-x-auto px-1 pb-1">
        <div className="grid w-max grid-flow-col grid-rows-[1rem_repeat(7,0.8125rem)] gap-[3px]">
          {Array.from({ length: 53 }, (_, w) => { const start = addDays(first, w * 7), m = Number(start.slice(8)) <= 7; return [
            <span key={`m${w}`} className="w-[0.8125rem] whitespace-nowrap text-2xs leading-none text-fg-3">{m ? monthShort(start) : ""}</span>,
            ...Array.from({ length: 7 }, (_, i) => { const d = addDays(start, i), x = by.get(d); return d > today ? <span key={d} /> : <button key={d} type="button" tabIndex={x ? 0 : -1} onClick={() => router.push(`/activiteiten/kalender?dag=${d}`)} title={`${dateLong(d)}: ${x ? `${x.n} keer, ${duration(x.s)}` : "rust"}`} aria-label={`${dateLong(d)}, ${x ? duration(x.s) : "rust"}`} className="size-[0.8125rem] rounded-[3px]" style={{ background: bg(x?.s ?? 0) }} />; }),
          ]; })}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-2xs text-fg-3">Rust{[0, 10, 45, 80, 120].map((m) => <span key={m} className="size-[0.8125rem] rounded-[3px]" style={{ background: bg(m * 60) }} />)}Meer dan 100 min</div>
    </>
  );
}
