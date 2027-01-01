import { dayInZone, timeInZone } from "@/lib/domain/dates";
import { cn } from "@/lib/cn";
import { dateShort } from "@/lib/format";
import { useSync } from "~/sync";

/** Dag en tijd van de laatste keer ophalen, met een stip: groen is vandaag, rood is langer geleden. Zelfde vorm als in Buitenkansje. */
export function Updated({ today, tz }: { today: string; tz: string }) {
  const { fetched } = useSync();
  if (!fetched) return null;
  const at = new Date(fetched), day = dayInZone(at, tz), time = timeInZone(at, tz), now = day === today;
  return (
    <div data-testid="ververst" role="img" aria-label={`Ververst op ${dateShort(day)} om ${time}${now ? ", vandaag" : ", niet vandaag"}`} className="flex flex-col items-end text-2xs leading-tight tabular-nums text-fg-2">
      <span>{dateShort(day)}</span><span className="flex items-center gap-1.5"><span className={cn("size-[7px] rounded-full", now ? "bg-good" : "bg-bad")} />{time}</span>
    </div>
  );
}
