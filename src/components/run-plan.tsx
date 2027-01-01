import { Clock3, Gauge, HeartPulse, MessageCircle, Repeat } from "lucide-react";
import { steadyPlan } from "@/lib/domain/blocks";
import type { RunPlan } from "@/lib/domain/plan";
import type { SportTip } from "@/lib/domain/sport-tip";
import { clock, dateLong } from "@/lib/format";
import { EasyLimit } from "./easy-limit";
import { Explain, Facts, Timeline } from "./timeline";
import { Card } from "./ui";

const Head = ({ t }: { t: SportTip }) => <div className="mb-3 flex items-start justify-between gap-3"><h2 className="leading-snug">{t.title}</h2><Explain title={t.title}><p className="text-fg-2">{t.why}</p><p className="font-medium">{t.step}</p></Explain></div>;

/** Na je kracht rustig fietsen, op dagen dat de blokken te zwaar zijn. */
export const EasyRide = ({ t }: { t: SportTip }) => <Card><Head t={t} /><Timeline plan={steadyPlan(15)} label="Tijdlijn van 15 minuten rustig fietsen" legend={[{ kind: "easy", text: "Rustig fietsen" }]} /><div className="mt-4"><Facts items={[{ icon: Clock3, value: "15 min", label: "In totaal" }, { icon: MessageCircle, value: "Praten lukt", label: "Tempo" }]} /></div></Card>;

const LOW = 100;
/** Tot welke hartslag het rustig is, met je laatste loop ernaast. */
function HeartBar({ limit, last, own }: { limit: number; last: number | null; own: boolean }) {
  const high = Math.max(limit + 40, (last ?? 0) + 10), at = (n: number) => `${Math.max(0, Math.min(100, ((n - LOW) / (high - LOW)) * 100))}%`, over = last !== null && last > limit;
  return (
    <div>
      <div className="flex items-center justify-between text-sm"><EasyLimit limit={limit + 1} own={own} /><span className="text-fg-2">Te snel</span></div>
      <div role="img" aria-label={`Rustig is onder ${limit + 1} slagen per minuut.${last ? ` Je laatste loop was gemiddeld ${last}.` : ""}`} className="relative flex h-3 gap-0.5"><span className="rounded-l-[4px] bg-good" style={{ width: at(limit) }} /><span className="flex-1 rounded-r-[4px] bg-track" />{last !== null && <span className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-fg ring-2 ring-card" style={{ left: at(last) }} />}</div>
      {last !== null && <div className="relative mt-2 h-5 text-sm"><span className="absolute whitespace-nowrap text-fg-2" style={over ? { right: `calc(100% - ${at(last)} - 1.5rem)` } : { left: `max(0px, calc(${at(last)} - 1.5rem))` }}>Vorige loop <span className="figure font-medium text-fg">{last}</span></span></div>}
    </div>
  );
}
/** De loop in drie kerngetallen. Weet Movara je rustige tempo, dan staat dat erbij. */
function runFacts(p: RunPlan) {
  const start = p.today.key === "run_start", hard = p.shape.filter((s) => s.kind === "hard").length;
  if (p.today.key === "run_pace") return [{ icon: Clock3, value: p.length, label: "Duur" }, { icon: Repeat, value: `${hard}× 1 km`, label: "In je doeltempo" }, { icon: Gauge, value: clock(p.pace ?? 0), label: "Per kilometer" }];
  if (p.today.key === "run_goal") return [{ icon: Clock3, value: p.length, label: "Duur" }, { icon: Gauge, value: clock(p.pace ?? 0), label: "Per kilometer" }];
  return p.today.key === "run_blocks" ? [{ icon: Clock3, value: p.length, label: "Duur" }, { icon: Repeat, value: "6× 1 min", label: "Hard" }, { icon: MessageCircle, value: "Paar woorden", label: "Tempo hard" }]
    : [{ icon: Clock3, value: p.length, label: "Duur" }, ...(p.limit !== null && !start ? [{ icon: HeartPulse, value: `< ${p.limit + 1}`, label: "Hartslag" }] : []), p.pace && !start ? { icon: Gauge, value: clock(p.pace), label: "Per kilometer" } : { icon: MessageCircle, value: "Praten lukt", label: "Tempo" }];
}
/** Bovenaan het verslag van een loop: één advies voor de volgende. */
export const NextRun = ({ p }: { p: RunPlan }) => <Card data-testid="volgende-loop"><p className="text-sm text-fg-2">Je volgende loop{p.from && `, vanaf ${dateLong(p.from)}`}</p><Head t={p.today} /><Facts items={runFacts(p)} /></Card>;

/** Wisselt het tempo, dan staat de loop als tijdlijn. */
const Shape = ({ p }: { p: RunPlan }) => p.today.key === "run_start" ? <div className="mb-4"><Timeline plan={p.shape} label="Tijdlijn van 15 minuten: steeds één minuut hardlopen en één minuut wandelen" legend={[{ kind: "easy", text: "Hardlopen, 1 min" }, { kind: "cool", text: "Wandelen, 1 min" }]} /></div>
  : p.today.key === "run_blocks" ? <div className="mb-4"><Timeline plan={p.shape} label="Tijdlijn van 30 minuten: 10 minuten inlopen, dan 6 keer 1 minuut hard met 2 minuten rustig ertussen" legend={[{ kind: "hard", text: "Hard, 1 min" }, { kind: "easy", text: "Rustig, 2 min" }, { kind: "warm", text: "In- en uitlopen" }]} /></div>
  : p.today.key === "run_pace" ? <div className="mb-4"><Timeline plan={p.shape} label={`Tijdlijn van ${p.length}: inlopen, dan kilometers in je doeltempo met 2 minuten rustig ertussen`} legend={[{ kind: "hard", text: "Doeltempo, 1 km" }, { kind: "easy", text: "Rustig, 2 min" }, { kind: "warm", text: "In- en uitlopen" }]} /></div> : null;

/** De loop vooraf: wat en hoe lang. De uitleg en je hartslagbalk staan op het scherm voor tijdens de loop. */
export const RunSummary = ({ p }: { p: RunPlan }) => <Card data-testid="samenvatting"><h3 className="mb-3 text-lg font-semibold leading-snug">{p.today.title}</h3><Shape p={p} /><Facts items={runFacts(p)} /></Card>;

/** De loop van vandaag in beeld. */
export function RunToday({ p, own }: { p: RunPlan; /** Je stelde de grens zelf in. */ own: boolean }) {
  const start = p.today.key === "run_start", blocks = ["run_blocks", "run_pace", "run_goal"].includes(p.today.key);
  return (
    <Card data-testid="loop"><Head t={p.today} />
      <Shape p={p} />{p.today.key === "run_blocks" && p.limit !== null && <div className="-mt-3 mb-4 text-sm"><EasyLimit limit={p.limit + 1} own={own} /></div>}
      {!start && !blocks && p.limit !== null && <div className="mb-4"><HeartBar limit={p.limit} last={p.lastHr} own={own} /></div>}
      <Facts items={runFacts(p)} />
    </Card>
  );
}
