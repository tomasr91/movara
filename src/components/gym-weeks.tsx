import { cn } from "@/lib/cn";
import { addDays, diffDays } from "@/lib/domain/dates";
import type { GymWeek } from "@/lib/domain/week-goal";
import { dateShort, dec, monthLabels } from "@/lib/format";
import { ChartCard } from "./charts";

/** Ga je vaak genoeg? Per week een rondje voor elke keer gym. Een open rondje is een keer die nog ontbreekt tot je doel. */
export function GymWeeks({ weeks, perWeek, goal, last, today, title = "Ga je vaak genoeg?", className }: { weeks: GymWeek[]; perWeek: number; goal: number; /** De dag van je laatste keer gym. */ last: string | null; today: string; title?: string; className?: string }) {
  const months = monthLabels(weeks.map((w) => addDays(w.from, 3))), ago = last ? diffDays(today, last) : 0, most = Math.max(goal, 1, ...weeks.map((w) => w.times));
  return (
    <div data-testid="gymweken"><ChartCard className={className} title={title} sub="Gemiddeld per week, laatste 4 weken" value={`${dec(perWeek)} van ${goal} keer`} table={{ head: ["Week tot en met", "Keer gym"], rows: [...weeks].reverse().map((w) => [dateShort(w.to), w.times]) }}>
      <div role="img" aria-label={`Keer gym per week, van oud naar nieuw: ${weeks.map((w) => w.times).join(", ")}. Doel ${goal}`} className="flex items-end gap-1">{weeks.map((w, i) => (
        <span key={w.to} className="flex flex-1 flex-col items-center gap-1.5">{Array.from({ length: most }, (_, n) => most - n).map((n) => <span key={n} className={cn("size-6 rounded-full", n > w.times && n <= goal && "border-2 border-line-strong")} style={n <= w.times ? { background: "var(--c-strength)" } : undefined} />)}<span className="mt-0.5 h-4 text-2xs leading-4 text-fg-2">{months[i]}</span></span>))}</div>
      {last && <p className="mt-3 border-t pt-3">Laatste keer: <span className="font-semibold">{dateShort(last)}</span>{ago === 0 ? ", vandaag" : ago === 1 ? ", gisteren" : `, ${ago} dagen geleden`}</p>}
    </ChartCard></div>
  );
}
