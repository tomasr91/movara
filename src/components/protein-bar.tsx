import { cn } from "@/lib/cn";

/** De balk op Home: groen zodra je in de range zit. Het lichtgroene stuk is de range, het streepje het begin ervan. */
export function ProteinBar({ value, from, to }: { value: number; from: number; to: number }) {
  const scale = Math.max(to, value) || 1, at = (n: number) => `${Math.min(100, (n / scale) * 100)}%`, done = value >= from;
  return (
    <div role="progressbar" aria-label={`Eiwit, goed van ${from} tot ${to} gram`} aria-valuemin={0} aria-valuemax={Math.round(scale)} aria-valuenow={Math.round(value)} className="relative mb-4 h-3">
      <div className="absolute inset-0 overflow-hidden rounded-[4px] bg-track"><span className="absolute inset-y-0" style={{ left: at(from), width: `calc(${at(to)} - ${at(from)})`, background: "color-mix(in oklab, var(--good) 35%, var(--track))" }} /><span className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: at(value), background: done ? "var(--good)" : "var(--enough-low)" }} /></div>
      <span aria-hidden className={cn("absolute -inset-y-1 w-[3px] rounded-full", done ? "bg-fg" : "bg-fg-3")} style={{ left: at(from) }} />
    </div>
  );
}
