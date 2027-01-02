import { ChevronRight } from "lucide-react";
import Link from "~/link";
import type { Race } from "@/lib/domain/aims";
import { kmh, type RaceHistory, type RaceView } from "@/lib/domain/race";
import { dateShort, dec, monthLong, monthShort } from "@/lib/format";
import { ChartCard, LayerBars, Trend } from "./charts";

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
const Key = ({ color, name, km }: { color: string; name: string; km?: string }) => <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: color }} />{name}{km && <span className="figure font-medium text-fg">{km}</span>}</span>;

/** Hoe ver je bent met je loopdoel, met de historie achter een tik: hoeveel van de afstand je al in je doeltempo aankunt, en wat je nu op de hele afstand zou lopen. */
export function RaceCard({ v: { aim, longest, speed, hold, reached } }: { v: RaceView }) {
  const goal = kmh(aim.pace);
  return (
    <Link href="/analyse?deel=loopdoel" data-testid="loopdoel" className="mb-3 block rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:bg-raised">
      <span className="flex items-center justify-between"><h2 className="text-base">{dec(aim.km)} km op {dec(goal)} km/u</h2><ChevronRight aria-hidden className="-mr-1 size-4 text-fg-3" strokeWidth={1.75} /></span>
      {reached ? <span className="font-medium text-good">Gehaald op {dateShort(reached)}</span> : <>
        <span className="mt-2 block"><Blocks km={aim.km} hold={hold ?? 0} longest={longest?.km ?? 0} /></span>
        <span className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-2xs text-fg-2">{longest ? <><Key color={SOLID} name={`${dec(goal)} km/u vol te houden`} km={hold === null ? "–" : `± ${dec(hold)} km`} /><Key color={SOFT} name="Verste loop" km={`${dec(longest.km)} km`} /></> : "Nog geen loop in de laatste 6 weken"}</span>
        {speed ? <span className="mt-1.5 flex items-baseline justify-between gap-3"><span className="text-sm text-fg-2">Verwachte snelheid op {dec(aim.km)} km</span><span className="figure whitespace-nowrap text-xl leading-tight">{dec(kmh(speed.pace))}<span className="text-sm font-normal text-fg-2"> km/u, doel {dec(goal)}</span></span></span> : longest && <span className="mt-2 block text-2xs text-fg-2">Je verwachte snelheid komt na een loop van minstens 3 km.</span>}
      </>}
    </Link>
  );
}

/** De historie achter de kaart: dezelfde drie cijfers, door de tijd. */
export function RacePart({ aim, now, history: { speed, months } }: { aim: Race; now: RaceView; history: RaceHistory }) {
  const goal = kmh(aim.pace), km = dec(aim.km), hold = `${dec(goal)} km/u vol te houden`;
  return (
    <div className="space-y-3">
      <ChartCard title={`Verwachte snelheid op ${km} km`} sub="Lijn: beste van 6 weken. Stip: een loop." value={now.speed ? `${dec(kmh(now.speed.pace))} km/u` : undefined} table={{ head: ["Datum", "Verwacht", "Deze loop"], rows: [...speed].reverse().map((p) => [dateShort(p.date), dec(p.value), dec(p.raw)]) }}>
        <Trend data={speed} unit="kmh" color={SOLID} target={{ value: goal, label: "Doel" }} height={200} valueLabel="Verwacht" rawLabel="Deze loop" /></ChartCard>
      <ChartCard title="Hoe ver je komt" sub="Per maand" table={{ head: ["Maand", `Op ${dec(goal)} km/u, geschat`, "Verste loop"], rows: [...months].reverse().map((m) => [monthLong(m.month), `${dec(m.hold)} km`, `${dec(m.longest)} km`]) }}>
        <LayerBars data={months.map((m) => ({ key: m.month, label: monthShort(m.month), long: monthLong(m.month), inner: m.hold, outer: m.longest }))} unit="km" inner={{ label: hold, color: SOLID }} outer={{ label: "Verste loop", color: SOFT }} target={{ value: aim.km, label: "Doel" }} height={200} />
        {months.length > 0 && <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-2"><Key color={SOLID} name={`${hold}, geschat`} /><Key color={SOFT} name="Verste loop" /></p>}</ChartCard>
    </div>
  );
}
