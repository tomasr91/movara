import Link from "~/link";
import { cn } from "@/lib/cn";
import { HEAT_KINDS, type HeatDay, type HeatKind, type Place } from "@/lib/domain/activity-stats";
import { dateLong, monthShort } from "@/lib/format";
import { PLACE_COLOR, PLACE_LABEL } from "./icons";

const LABEL: Record<HeatKind, string> = { ...PLACE_LABEL, commute: "Elektrisch naar werk" };
const COMMUTE = "var(--c-walk)";
const fill = (kinds: HeatKind[]) => {
  const k = kinds.filter((x): x is Place => x !== "commute");
  // Twee soorten op één dag is altijd kracht en cardio, ook als dat los van elkaar was.
  return k.length > 1 ? PLACE_COLOR.gymCardio : k.length ? PLACE_COLOR[k[0]] : "var(--track)";
};
/** Fietsen naar werk is een rondje in plaats van een vlak, zodat het ook zonder kleur te onderscheiden is. */
const Cell = ({ kinds, className }: { kinds: HeatKind[]; className?: string }) => (
  <span className={cn("grid place-items-center rounded-[3px]", className)} style={{ background: fill(kinds) }}>
    {kinds.includes("commute") && <span className={cn("rounded-full", kinds.length > 1 ? "size-[65%] border-[1.5px] border-card" : "size-[70%]")} style={{ background: COMMUTE }} />}
  </span>
);

/** Een vakje per dag, een kolom per week. Tik op een dag om te zien wat je deed. */
export function Heatmap({ weeks, months, day, today }: { weeks: HeatDay[][]; months: { month: string; at: number }[]; day: string; today: string }) {
  const used = HEAT_KINDS.filter((k) => weeks.some((w) => w.some((d) => d.kinds.includes(k))));
  const cols = { gridTemplateColumns: `1rem repeat(${weeks.length}, minmax(0, 1fr))` };
  return (
    <div>
      <div className="mb-1 grid text-2xs text-fg-3" style={cols} aria-hidden>{months.map((m) => <span key={m.month} className="row-start-1 whitespace-nowrap" style={{ gridColumnStart: m.at + 2, gridColumnEnd: "span 3" }}>{monthShort(m.month).replace(".", "")}</span>)}</div>
      <div className="grid grid-flow-col grid-rows-7" style={cols} data-testid="heatmap">
        {["ma", "", "wo", "", "vr", "", "zo"].map((d, i) => <span key={i} className="flex items-center text-[0.625rem] leading-none text-fg-3" aria-hidden>{d}</span>)}
        {weeks.flat().map((d) => d.date > today ? <span key={d.date} className="aspect-square" /> : (
          <Link key={d.date} href={`/activiteiten?dag=${d.date}`} scroll={false} aria-current={d.date === day ? "date" : undefined} aria-label={`${dateLong(d.date)}, ${d.kinds.length ? d.kinds.map((k) => LABEL[k].toLowerCase()).join(", ") : d.count ? "korte beweging" : "niets"}`} className="grid aspect-square p-px">
            <Cell kinds={d.kinds} className={cn("size-full", d.date === day && "outline-2 outline-fg")} />
          </Link>))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-fg-2">{used.map((k) => <li key={k} className="inline-flex items-center gap-1.5"><Cell kinds={[k]} className="size-3" />{LABEL[k]}</li>)}</ul>
    </div>
  );
}
