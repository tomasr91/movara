import { cn } from "@/lib/cn";
import { MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";

/* Elke helft wordt gespiegeld, zodat beide kanten altijd gelijk zijn. */
const FRONT: Partial<Record<MuscleId, string[]>> = {
  shoulders: ["M35 37c-7 0-12 4-13 11-.5 4 .5 7 2 9 4-2 7-6 8-11 .6-3.500 1.600-6 3-9Z"],
  chest: ["M49 40c-6-2-11-1.500-13.500.5C33.500 44 33 49 33.500 53c2 5 9 7.500 15.500 4.500Z"],
  biceps: ["M23.500 59c-2.800 3-4 8-4 13.500 0 4 1 7 2.500 8 2.500-.8 5-5 6-10 .8-5 .5-9.500-.8-13.500-1.200.8-2.400 1.500-3.700 2Z"],
  abs: ["M43 61.500h6v8h-6.500Z", "M42.500 71.500h6.500v8h-6.500Z", "M42.500 81.500h6.500v8H43Z", "M43.200 91.500h5.800V106c-3-2-5-7-5.800-14.500Z"],
  quads: ["M36.500 107c-3.500 7-4.500 17-3.500 27 .6 7 2 12 4 15 2.500 1 6 1 8.500-.5 1.500-8 2.500-17 2.500-25-4-4-8-10-11.500-16.500Z"],
};
const BACK: Partial<Record<MuscleId, string[]>> = {
  shoulders: ["M34 38c-6.500.5-11 4.500-12 11-.4 3.500.4 6 1.800 8 4-1.500 7.200-5 9-10 .8-3 1.200-6 1.200-9Z"],
  back: ["M49 29c-1 4-4.500 6.500-12.500 8.500-.5 4 0 7 1 9.500 4 1 8 4 11.500 9Z", "M35.500 47.500c-2 4-2.200 9-1.500 14 1.200 6.500 3.700 12.300 6.500 17.500L49 69V59.500c-3.500-6-8-10.500-13.500-12Z"],
  lower_back: ["M49 72l-7.500 8.800c.2 3-.8 5.700-2.500 8.200 3.600-.5 7 .4 10 2.500Z"],
  triceps: ["M23.500 59c-2.800 3-4.200 8-4.200 13.500 0 4 1 7.500 2.700 8.500 2.700-.8 5.200-5 6-10.500.8-5 .5-9.500-.8-13.500-1.200.8-2.400 1.500-3.700 2Z"],
  glutes: ["M36.500 92c-3 4-4.200 9-3.500 14 2 4 6 6 10.500 5.500 3-.4 5-1.500 5.500-3.500V95c-3.500-3.500-8-4.500-12.500-3Z"],
  hamstrings: ["M33.200 111c-.8 8-.6 16 .6 24 .7 5 1.700 9.500 3 13 2.500 1.200 5.500 1.200 8 0 1.700-8 3-18 3.200-35.500-5 2.500-10.500 2-14.800-1.500Z"],
  calves: ["M35.500 155c-2 6-2.300 13-1 19 .8 4 2 7 3.500 9 2 .8 4 .6 5.500-.4 2-7 2.500-18 1-27.600-2.800-1.500-6.200-1.500-9 0Z"],
};
const BASE = "M50 2c-5.500 0-9 4-9 9.500 0 5 1.800 9 4.500 11.300V28c-1.500 4-5 6.300-11 8-8 1-13 5-14 13-1 5-1.500 9-2.500 14-1 7-3.500 13-4.500 20-1 6-2 11-3 16-.8 4 .2 8 2.500 9.500 2.500.5 4.500-3 5-7 1.500-7 4-13 6-20 1.800-6 3.500-11.500 5-17 1.500 6 3.500 11 4 17-.5 5-2.500 9-3.500 14-1.500 9-1.800 20-.8 32 .8 8 2.500 14 3.300 21 .3 4-1 8-1 13 0 9 2 17 3.500 25 .5 4-1.500 7-3 10-.8 3 2 4 6 4s6-1 6-4-.7-7-.5-11c1-8 2.300-15 2-24-.2-4.500-1-8-.5-12.500 1.500-10 4-21 5-34.500Z";

/** Voor- en achterkant van het lichaam. `level` is de kleursterkte per spiergroep, van 0 tot 1. `active` krijgt een rand. */
export function BodyMap({ level, className, label, active }: { level: Partial<Record<MuscleId, number>>; className?: string; label?: string; active?: MuscleId | null }) {
  const half = (m: Partial<Record<MuscleId, string[]>>) => (
    <>
      <path d={BASE} fill="var(--track)" />
      {Object.entries(m).flatMap(([id, ds]) => ds.map((d) => { const v = level[id as MuscleId] ?? 0; return <path key={d} d={d} data-muscle={id} stroke={id === active ? "var(--fg)" : undefined} strokeWidth={1.2} fill={v ? `color-mix(in oklab, var(--accent) ${Math.round(22 + v * 78)}%, var(--track))` : "color-mix(in oklab, var(--fg-3) 22%, var(--track))"} />; }))}
    </>
  );
  const names = Object.entries(level).filter(([, v]) => v).map(([m]) => MUSCLE_LABEL[m as MuscleId]);
  return (
    <svg viewBox="0 0 210 214" className={cn("h-auto w-full", className)} role="img" aria-label={label ?? `Gemarkeerd: ${names.join(", ") || "geen spiergroepen"}`}>
      {[FRONT, BACK].map((m, i) => <g key={i} transform={`translate(${i * 108} 0)`}><g>{half(m)}</g><g transform="translate(100 0) scale(-1 1)">{half(m)}</g></g>)}
    </svg>
  );
}
export const exerciseLevel = (e: { primary: MuscleId[]; secondary: MuscleId[] }) => Object.fromEntries([...e.secondary.map((m) => [m, 0.3]), ...e.primary.map((m) => [m, 1])]) as Partial<Record<MuscleId, number>>;
