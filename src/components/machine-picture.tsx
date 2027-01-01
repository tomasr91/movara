import { cn } from "@/lib/cn";
import type { MachineAdvice, Times } from "@/lib/domain/plan";
import { FIGURES, small, type Frame, type Part } from "./machine-figure";
import { Sheet } from "./client";
import { Badge } from "./ui";

const COLOR: Record<Part["kind"], string> = { frame: "color-mix(in srgb, var(--fg) 22%, var(--card))", pad: "var(--fg-3)", move: "var(--accent)", body: "var(--fg)" };
/** Heen, even vasthouden en rustiger terug. */
const STEPS = [0, 0.25, 0.5, 0.75, 1, 1, 0.75, 0.5, 0.25, 0, 0], TIMES = "0;0.08;0.16;0.24;0.32;0.44;0.56;0.68;0.8;0.92;1";

function Drawing({ parts, still, moving, box = "16 0 172 160", className }: { parts: Frame; box?: string; /** De beginstand, vaag erachter. */ still?: Frame; moving?: Frame[]; className?: string }) {
  return (
    <svg viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {still && <g opacity={0.2}>{still.map((p, i) => p.d !== parts[i].d && <path key={i} d={p.d} strokeWidth={p.w} style={{ stroke: COLOR[p.kind] }} />)}</g>}
      {parts.map((p, i) => {
        const anim = moving && moving.some((f) => f[i].d !== p.d) && <animate attributeName="d" dur="4s" repeatCount="indefinite" keyTimes={TIMES} values={moving.map((f) => f[i].d).join(";")} />;
        return <g key={i}>{p.kind !== "frame" && <path d={p.d} strokeWidth={p.w + 3} style={{ stroke: "var(--card)" }}>{anim}</path>}<path d={p.d} strokeWidth={p.w} style={{ stroke: COLOR[p.kind] }}>{anim}</path></g>;
      })}
    </svg>
  );
}

/** Klein plaatje van een apparaat met iemand erop. Zonder tekening blijft de plek leeg. */
export function MachineIcon({ slug, className }: { slug: string; className?: string }) {
  if (!FIGURES[slug]) return <span className={className} />;
  const { parts, box } = small(slug);
  return <Drawing parts={parts} box={box} className={className} />;
}
/** De beweging in het groot, met hoe je zit en wat je doet. */
export function MachineMotion({ slug }: { slug: string }) {
  const f = FIGURES[slug];
  if (!f) return null;
  const start = f.draw(0), end = f.draw(1);
  return (
    <>
      <Drawing parts={start} moving={STEPS.map(f.draw)} className="mx-auto w-full max-w-64 motion-reduce:hidden" />
      <Drawing parts={end} still={start} className="mx-auto hidden w-full max-w-64 motion-reduce:block" />
      <p className="mt-3 text-fg-2">{f.sit}</p><p className="mt-2 text-fg-2">{f.go}</p>
    </>
  );
}

/** Hoe vaak je iets doet, groot genoeg om tussen twee sets te lezen. */
export const TimesMark = ({ n }: { n: Times }) => <span className={cn("figure w-10 shrink-0 text-right text-2xl leading-7", n === 1 && "text-fg-2")}>{n}x</span>;
/** Alleen als er iets verandert. */
export const MoveBadge = ({ m }: { m: MachineAdvice }) => m.label && <Badge className="text-accent-text">{m.label}</Badge>;
/** Eén apparaat met het advies. Een tik laat de beweging zien. */
export function MachineRow({ m }: { m: MachineAdvice }) {
  return (
    <Sheet title={m.name} trigger={<button type="button" data-testid="apparaat" className="flex w-full gap-3 px-3 py-3 text-left hover:bg-raised"><MachineIcon slug={m.id} className="size-11 shrink-0" />
      <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-x-2"><span className="font-semibold">{m.name}</span><MoveBadge m={m} /></span>
        <span className="mt-0.5 block font-medium">{m.now}</span><span className="mt-0.5 block text-sm text-fg-2">{m.why}</span></span><TimesMark n={m.times} /></button>}>
      <MachineMotion slug={m.id} />
    </Sheet>
  );
}
/** De apparaten uit een tip, klein naast elkaar. Een tik laat de beweging zien. */
export function TipMachines({ slugs }: { slugs?: string[] }) {
  const known = (slugs ?? []).filter((s) => FIGURES[s]);
  return known.length > 0 && <div className="-ml-1 mt-2 flex flex-wrap gap-x-4">{known.map((s) => <Sheet key={s} title={FIGURES[s].name} trigger={<button type="button" className="flex min-h-11 items-center gap-2 text-sm text-fg-2"><MachineIcon slug={s} className="size-9" />{FIGURES[s].name}</button>}><MachineMotion slug={s} /></Sheet>)}</div>;
}
