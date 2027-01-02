import { ChevronRight } from "lucide-react";
import Link from "~/link";
import { kmh, type RaceView } from "@/lib/domain/race";
import { dateShort, dec } from "@/lib/format";

const SOLID = "var(--c-run)", SOFT = "color-mix(in srgb, var(--c-run) 32%, var(--track))";
/** Je doelafstand, een blokje per kilometer. Vol is wat je in je doeltempo volhoudt, licht wat je al eens liep. */
function Blocks({ km, hold, longest }: { km: number; hold: number; longest: number }) {
  const part = (to: number, i: number, size: number) => `${Math.min(1, Math.max(0, (to - i) / size)) * 100}%`;
  return (
    <span role="img" aria-label={`Van de ${dec(km)} km houd je er naar schatting ${dec(hold)} vol in je doeltempo. Je verste loop was ${dec(longest)} km.`} className="flex gap-0.5">
      {Array.from({ length: Math.ceil(km) }, (_, i) => { const size = Math.min(1, km - i); return (
        <span key={i} className="relative h-3.5 overflow-hidden rounded-[3px] bg-track" style={{ flex: `${size} 1 0` }}>
          <span className="absolute inset-y-0 left-0" style={{ width: part(longest, i, size), background: SOFT }} /><span className="absolute inset-y-0 left-0" style={{ width: part(hold, i, size), background: SOLID }} />
        </span>); })}
    </span>
  );
}
const Key = ({ color, name, km }: { color: string; name: string; km: string }) => <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: color }} />{name}<span className="figure font-medium text-fg">{km}</span></span>;

/** Hoe ver je bent met je loopdoel: hoeveel van de afstand je al in je doeltempo aankunt, en wat je nu op de hele afstand zou lopen. */
export function RaceCard({ v: { aim, longest, speed, hold, reached } }: { v: RaceView }) {
  const goal = kmh(aim.pace), minutes = (pace: number) => dec(Math.round((pace * aim.km) / 60));
  const rows = speed ? [{ name: "Verwachte tijd", now: minutes(speed.pace), to: `min, doel ${minutes(aim.pace)}` }, { name: "Verwachte snelheid", now: dec(kmh(speed.pace)), to: `km/u, doel ${dec(goal)}` }] : [];
  return (
    <Link href="/hardlopen" data-testid="loopdoel" className="mb-3 block rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:bg-raised">
      <span className="flex items-center justify-between"><h2 className="text-base">{dec(aim.km)} km op {dec(goal)} km/u</h2><ChevronRight aria-hidden className="-mr-1 size-4 text-fg-3" strokeWidth={1.75} /></span>
      {reached ? <span className="font-medium text-good">Gehaald op {dateShort(reached)}</span> : <>
        <span className="mt-2 block"><Blocks km={aim.km} hold={hold ?? 0} longest={longest?.km ?? 0} /></span>
        <span className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-2xs text-fg-2">{longest ? <><Key color={SOLID} name={`Op ${dec(goal)} km/u, ${speed?.rough ? "grof " : ""}geschat`} km={hold === null ? "–" : `${dec(hold)} km`} /><Key color={SOFT} name="Verste loop" km={`${dec(longest.km)} km`} /></> : "Nog geen loop in de laatste 6 weken"}</span>
        {speed ? <span className="mt-2 grid grid-cols-2 gap-4">{rows.map((r) => <span key={r.name} className="flex flex-col"><span className="text-[13px] text-fg-2">{r.name}</span><span className="figure whitespace-nowrap text-xl leading-tight">{r.now}<span className="text-sm font-normal text-fg-2"> {r.to}</span></span></span>)}</span> : longest && <span className="mt-2 block text-2xs text-fg-2">Je verwachte tijd komt na een loop van minstens 3 km.</span>}
      </>}
    </Link>
  );
}
