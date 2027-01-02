import { useState, type ReactNode } from "react";
import Link from "~/link";
import type { CoachWeek as Week } from "@/lib/domain/week-ahead";
import { cn } from "@/lib/cn";
import { dateLong } from "@/lib/format";
import { Choice } from "./client";
import { PLACE_COLOR, PLACE_LABEL } from "./icons";
import { Card } from "./ui";

export type CoachTab = "week" | "lang";
/** Twee coaches: één voor deze week en één die verder kijkt. */
export function CoachTabs({ start, week, long }: { start: CoachTab; week: ReactNode; long: ReactNode }) {
  const [tab, set] = useState<CoachTab>(start);
  return <><Choice label="Periode" value={tab} onChange={set} options={[{ value: "week", label: "Deze week" }, { value: "lang", label: "Lange termijn" }]} className="mb-4" /><div hidden={tab !== "week"}>{week}</div><div hidden={tab !== "lang"}>{long}</div></>;
}

const DAY = ["zo", "ma", "di", "wo", "do", "vr", "za"], weekday = (d: string) => DAY[new Date(`${d}T12:00:00Z`).getUTCDay()];
const NEXT = { gym: { label: "Gym", href: "/sportschool", color: PLACE_COLOR.gym }, run: { label: "Lopen", href: "/hardlopen", color: PLACE_COLOR.cardio } };
const Strip = ({ title, children }: { title: string; children: ReactNode }) => <div><h2 className="mb-2 text-base">{title}</h2><ol className="grid grid-cols-7 gap-1.5 text-center text-2xs">{children}</ol></div>;
const box = "mx-auto mb-1 grid aspect-square w-full max-w-11 place-items-center rounded-[10px] font-semibold";
const Day = ({ date, today, children }: { date: string; today: string; children: ReactNode }) => <li className="min-w-0">{children}<span className={cn("block", date === today ? "font-semibold text-fg" : "text-fg-3")}>{weekday(date)}</span></li>;

/** Wat je deed is een gevuld vlak, wat eraan komt een rand. De eerste van elke soort opent de training. */
export function CoachWeekCard({ week, today }: { week: Week; today: string }) {
  return (
    <Card data-testid="coachweek" className="space-y-4">
      <Strip title="Gedaan">{week.back.map((d) => <Day key={d.date} date={d.date} today={today}><span role="img" aria-label={`${dateLong(d.date)}, ${d.place ? PLACE_LABEL[d.place].toLowerCase() : "geen training"}`} className={box} style={{ background: d.place ? PLACE_COLOR[d.place] : "var(--track)" }} /></Day>)}</Strip>
      <Strip title="Komt eraan">{week.ahead.map((d, i) => { const x = d.key && NEXT[d.key], first = x && !week.ahead.slice(0, i).some((y) => y.key === d.key), style = x ? { border: `2px solid ${x.color}`, color: x.color, background: `color-mix(in srgb, ${x.color} 8%, var(--card))` } : { background: "var(--track)" }, name = `${dateLong(d.date)}, ${x ? x.label.toLowerCase() : "rust"}`; return (
        <Day key={d.date} date={d.date} today={today}>{first ? <Link href={x.href} aria-label={name} className={box} style={style}>{x.label}</Link> : <span role="img" aria-label={name} className={box} style={style}>{x?.label}</span>}</Day>); })}</Strip>
      <p className="text-sm text-fg-2">Een voorstel. Het schuift mee met wat je doet.</p>
    </Card>
  );
}
