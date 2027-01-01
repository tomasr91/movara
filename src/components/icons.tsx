import { Activity, Backpack, Bike, Dumbbell, Flower2, Footprints, House, Mountain, Users, Volleyball, Waves, type LucideIcon } from "lucide-react";
import type { Place } from "@/lib/domain/activity-stats";
import type { Category } from "@/lib/domain/types";
import { cn } from "@/lib/cn";

/** Beeldmerk: twee baanbochten die samen een stijgende M vormen. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="4.5" className={className} aria-hidden>
      <path d="M5.25 28V18.5a5.25 5.25 0 0 1 10.5 0V28M15.75 18.5V9.75a5.5 5.5 0 0 1 11 0V28" />
    </svg>
  );
}
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-fg", className)}>
      <Mark className="size-6 text-accent" />
      <span className="display text-lg leading-none">Movara</span>
    </span>
  );
}

export function Runner({ className, strokeWidth = 1.75 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="15.5" cy="4" r="1.8" /><path d="M7 10.5 9.5 7.5l4 .8 2.3 3.2H19" /><path d="m13.5 8.3-2.5 5 3.5 2.7L14 21" /><path d="M10.7 14.3 9 17.5H4.5" />
    </svg>
  );
}
function Racket({ className, strokeWidth = 1.75 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <ellipse cx="14.5" cy="8.5" rx="5" ry="6.5" transform="rotate(45 14.5 8.5)" /><path d="M10 13 4 19.5" /><circle cx="19" cy="19" r="1.8" />
    </svg>
  );
}
const ICONS: Record<string, LucideIcon | typeof Runner> = {
  strength: Dumbbell, home: House, run: Runner, mountain: Mountain, walk: Footprints, hike: Backpack, bike: Bike, swim: Waves, ball: Volleyball, racket: Racket, yoga: Flower2, group: Users, activity: Activity,
};
/** Wat je deed, gelijk in kalender en grafiek. Gym/cardio is half gym, half cardio. Als vlak (CSS `background`); voor SVG staat in `MixBars` een eigen verloop. */
export const PLACE_COLOR: Record<Place, string> = { gym: "var(--c-strength)", gymCardio: "linear-gradient(135deg, var(--c-strength) 50%, var(--c-run) 50%)", cardio: "var(--c-run)" };
export const PLACE_LABEL: Record<Place, string> = { gym: "Gym", gymCardio: "Gym/cardio", cardio: "Cardio" };
/** Rood is kracht, blauw is alle cardio. */
const catVar = (c: Category) => (c === "strength" ? "var(--c-strength)" : "var(--c-run)");

export function SportIcon({ icon, category, className }: { icon: string; category: Category; className?: string }) {
  const I = ICONS[icon] ?? Activity;
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", className)} style={{ color: catVar(category), background: `color-mix(in oklab, ${catVar(category)} 13%, transparent)` }}>
      <I className="size-5" strokeWidth={1.75} />
    </span>
  );
}
