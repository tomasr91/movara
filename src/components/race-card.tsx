import { ChevronRight } from "lucide-react";
import Link from "~/link";
import { kmh, type RaceView } from "@/lib/domain/race";
import { dateShort, dec } from "@/lib/format";

/** Hoe ver je bent met je loopdoel, in de twee delen waar het uit bestaat: de afstand en de snelheid. */
export function RaceCard({ v: { aim, longest, speed, reached } }: { v: RaceView }) {
  const goal = kmh(aim.pace), rows = [
    { name: "Afstand", now: longest?.km ?? null, to: aim.km, unit: "km", note: longest ? `Je langste loop, ${dateShort(longest.date)}` : "Nog geen loop in de laatste 6 weken" },
    { name: "Snelheid", now: speed ? kmh(speed.pace) : null, to: goal, unit: "km/u", note: speed ? `${speed.rough ? "Grof geschat" : "Geschat"} voor ${dec(aim.km)} km, uit je loop van ${dateShort(speed.from.date)}` : "Komt na een loop van minstens 3 km" },
  ];
  return (
    <Link href="/hardlopen" data-testid="loopdoel" className="mb-3 block rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:bg-raised">
      <span className="flex items-center justify-between"><h2 className="text-base">{dec(aim.km)} km op {dec(goal)} km/u</h2><ChevronRight aria-hidden className="-mr-1 size-4 text-fg-3" strokeWidth={1.75} /></span>
      {reached ? <span className="font-medium text-good">Gehaald op {dateShort(reached)}</span> : <span className="mt-2 grid grid-cols-2 gap-4">{rows.map((r) => (
        <span key={r.name} className="flex flex-col"><span className="text-sm text-fg-2">{r.name}</span><span className="figure text-xl leading-tight">{r.now === null ? "–" : dec(r.now)}<span className="text-sm font-normal text-fg-2"> van {dec(r.to)} {r.unit}</span></span>
          <span aria-hidden className="my-1.5 h-2 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px]" style={{ width: `${Math.min(1, (r.now ?? 0) / r.to) * 100}%`, background: "var(--c-run)" }} /></span><span className="text-2xs leading-tight text-fg-2">{r.note}</span></span>))}</span>}
    </Link>
  );
}
