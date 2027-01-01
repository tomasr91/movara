import { ChevronRight } from "lucide-react";
import Link from "~/link";
import { kmh, type RaceView } from "@/lib/domain/race";
import { clock, dec } from "@/lib/format";

/** Eén deel van het doel als baan, met de finish op je doel. */
function Track({ label, value, now, goal, share }: { label: string; value: string; now: string; goal: string; share: number }) {
  const at = Math.max(0, Math.min(1, share)) * 100;
  return (
    <span className="block">
      <span className="flex items-baseline justify-between gap-3"><span className="text-sm text-(--hero-2)">{label}</span><span className="figure">{now}<span className="font-normal text-(--hero-2)"> van {goal}</span></span></span>
      <span role="img" aria-label={value} className="relative mt-2 block h-2.5 rounded-full bg-(--hero-track)">
        {share > 0 && <span className="absolute inset-y-0 left-0 rounded-full bg-(--hero-bar)" style={{ width: `max(${at}%, 10px)` }} />}
        <span aria-hidden className="absolute -inset-y-1 right-0 w-[3px] rounded-full bg-(--hero-fg)" />
      </span>
    </span>
  );
}
/** Waar je staat met je loopdoel: hoe ver je komt, en hoe snel je de afstand nu naar schatting loopt. */
export function RaceCard({ v }: { v: RaceView }) {
  const { aim, longest, speed } = v, name = `${dec(aim.km)} km`, goal = dec(kmh(aim.pace)), fast = speed ? kmh(speed.pace) : 0;
  return (
    <Link href="/analyse?deel=10km" data-testid="loopdoel" className="block rounded-[20px] bg-(--hero) p-5 text-(--hero-fg)">
      <span className="flex items-start justify-between gap-3"><h2 className="text-base font-medium text-(--hero-2)">{name} op {goal} km/u</h2><ChevronRight aria-hidden className="-mr-1 size-5 text-(--hero-2)" strokeWidth={1.75} /></span>
      {v.reached ? <span className="display mt-1 block text-3xl">Gehaald</span>
        : speed && !speed.rough ? <span className="mt-1 flex items-baseline gap-2"><span className="figure text-5xl leading-tight">{clock(speed.pace * aim.km)}</span><span className="text-sm text-(--hero-2)">naar schatting nu,<br />je doel is {clock(aim.pace * aim.km)}</span></span>
        : <span className="display mt-1 block text-2xl leading-snug">{longest ? `Loop ${dec(aim.km / 2)} km, dan schat Tempo je tijd` : "Je eerste loop zet hier de beginstand"}</span>}
      <span className="mt-5 block space-y-4">
        <Track label="Verste loop" now={longest ? dec(longest.km) : "0"} goal={name} share={longest ? longest.km / aim.km : 0} value={`Verste loop ${longest ? dec(longest.km) : 0} van ${name}`} />
        <Track label={`Snelheid op ${name}`} now={speed ? dec(fast) : "0"} goal={`${goal} km/u`} share={fast / kmh(aim.pace)} value={`Snelheid ${dec(fast)} van ${goal} km per uur`} />
      </span>
    </Link>
  );
}
