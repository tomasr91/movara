import { addDays } from "./dates";
import { round, workSets } from "./strength";
import type { LiftSession } from "./types";

/**
 * Een krachtmeting op een EGYM-apparaat: het hoogste gewicht dat je één keer kunt. Dit is de maat voor vooruitgang op zo'n
 * apparaat. De gewichten van de sets zijn dat niet: EGYM wisselt elke paar weken van methode, met andere herhalingen en een
 * ander gewicht bij dezelfde kracht.
 */
export type StrengthTest = { exerciseId: string; exerciseSlug: string; exerciseName: string; date: string; kg: number };
export type StrengthTrend = {
  id: string; slug: string; name: string; points: { date: string; value: number }[];
  now: number; date: string;
  /** De meting van ongeveer drie maanden terug, of anders de eerste. Null als er nog te weinig tijd tussen zit. */
  from: { date: string; value: number } | null;
  /** Verhouding ten opzichte van `from`: 0,05 is 5% sterker. */
  change: number | null;
  best: { date: string; value: number };
  /** Hele weken sinds de beste meting, als er daarna al minstens twee keer zonder verbetering is gemeten. Anders null. */
  stalledWeeks: number | null;
};

const BACK = 91, MIN_GAP = 28, RECENT = 70, WINDOW = 182, STALL_DAYS = 56;
/** Een meting schommelt van dag tot dag. Kleiner dan 3% heet daarom gelijk. */
export const SAME = 0.03;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Per apparaat dat de laatste tien weken nog gemeten is, van meeste naar minste vooruitgang. */
export function strengthTrends(tests: StrengthTest[], today: string): StrengthTrend[] {
  const by = new Map<string, StrengthTest[]>();
  for (const t of [...tests].filter((x) => x.date <= today).sort((a, b) => a.date.localeCompare(b.date))) (by.get(t.exerciseId) ?? by.set(t.exerciseId, []).get(t.exerciseId)!).push(t);
  const out: StrengthTrend[] = [];
  for (const [id, h] of by) {
    const points = h.map((t) => ({ date: t.date, value: t.kg })), last = points.at(-1)!;
    if (last.date < addDays(today, -RECENT)) continue;
    const old = points.filter((p) => p.date <= addDays(today, -BACK)).at(-1) ?? points[0], from = days(old.date, last.date) >= MIN_GAP ? old : null;
    let best = points.find((p) => p.date >= addDays(today, -WINDOW))!;
    for (const p of points) if (p.date > best.date && p.value > best.value) best = p;
    const since = points.filter((p) => p.date > best.date).length, stalled = since >= 2 && days(best.date, today) >= STALL_DAYS;
    out.push({ id, slug: h[0].exerciseSlug, name: h[0].exerciseName.replace(/ \(machine\)$/, ""), points, now: last.value, date: last.date, from, change: from && last.value / from.value - 1, best, stalledWeeks: stalled ? Math.floor(days(best.date, today) / 7) : null });
  }
  return out.sort((a, b) => (b.change ?? -9) - (a.change ?? -9) || a.name.localeCompare(b.name));
}

/** Trainingen in vier weken en het gebruikelijke aantal sets, om een periode met vooruitgang met nu te vergelijken. */
export function effort(lifts: LiftSession[], exerciseId: string, until: string): { sessions: number; sets: number } {
  const n = lifts.filter((l) => l.exerciseId === exerciseId && l.date > addDays(until, -28) && l.date <= until).map((l) => workSets(l).length).filter((x) => x > 0);
  return { sessions: n.length, sets: n.length ? round(n.reduce((a, b) => a + b, 0) / n.length) : 0 };
}
