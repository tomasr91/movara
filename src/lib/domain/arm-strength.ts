import { addDays, diffDays } from "./dates";
import type { CoachData } from "./insights";
import { cleanName } from "./loose-sets";
import { EXTRAS } from "./plan";
import { performance, round } from "./strength";
import { SAME, strengthTrends, type StrengthTrend } from "./strength-tests";
import { MUSCLE_LABEL, type MuscleId } from "./types";

/** Hoe sterk je bent met één spier van je armen of schouders. Zonder `trend` deed je er nog geen oefening voor. */
export type ArmRow = { muscle: MuscleId; label: string; name: string; trend: StrengthTrend | null; /** De maat komt uit je sets en niet uit een krachtmeting. */ fromSets: boolean };
export type StrengthRows = { arms: ArmRow[]; machines: StrengthTrend[] };

const RECENT = 70, BACK = 91, MIN_GAP = 14;

/**
 * Verloop uit je sets, voor oefeningen zonder krachtmeting: per dag de beste set, omgerekend naar wat je één keer kunt.
 * Er zit minstens twee weken tussen begin en nu, want van dag tot dag schommelt het. Null als er niets te meten valt.
 */
function fromSets(d: CoachData, exerciseId: string): StrengthTrend | null {
  const h = d.lifts.filter((l) => l.exerciseId === exerciseId && l.date <= d.today), by = new Map<string, number>();
  for (const l of h) { const v = performance(l); if (v !== null) by.set(l.date, Math.max(v, by.get(l.date) ?? 0)); }
  const points = [...by].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value: round(value) })), last = points.at(-1);
  if (!last) return null;
  const old = points.filter((p) => p.date <= addDays(d.today, -BACK)).at(-1) ?? points[0], from = diffDays(last.date, old.date) >= MIN_GAP ? old : null;
  return { id: exerciseId, slug: h[0].exerciseSlug, name: cleanName(h[0].exerciseName), points, now: last.value, date: last.date, from, change: from && last.value / from.value - 1, best: points.reduce((a, b) => (b.value > a.value ? b : a)), stalledWeeks: null };
}

/** Eerst je schouders en armen, want daar ligt de nadruk, en dan de andere apparaten. Per spier telt de oefening die je het laatst deed. */
export function strengthRows(d: CoachData): StrengthRows {
  const trends = strengthTrends(d.tests, d.today);
  const { focus } = d.aims, arms = EXTRAS.filter((e) => !focus.length || focus.includes(e.muscle)).map((e): ArmRow => {
    const lift = d.lifts.filter((l) => l.primary[0] === e.muscle && !l.bodyweight && l.date > addDays(d.today, -RECENT) && l.date <= d.today).sort((a, b) => b.date.localeCompare(a.date))[0], tested = lift && trends.find((t) => t.id === lift.exerciseId), trend = tested ?? (lift ? fromSets(d, lift.exerciseId) : null);
    return { muscle: e.muscle, label: MUSCLE_LABEL[e.muscle], name: trend?.name ?? e.name, trend, fromSets: !tested };
  });
  const used = new Set(arms.flatMap((a) => a.trend?.id ?? [])), machines = trends.filter((t) => !used.has(t.id));
  // Wie nog geen kracht bijhoudt, krijgt geen lege rijen.
  return { arms: machines.length || used.size ? arms : [], machines };
}

/** Een oefening met een verschil. `fromSets`: uit je sets berekend, niet gemeten. */
export type Measured = { t: StrengthTrend; change: number; fromSets: boolean };
/** Alles in drie groepen, per groep het grootste verschil vooraan. `fresh` zijn oefeningen die je nog te kort doet om te vergelijken. */
export function strengthGroups({ arms, machines }: StrengthRows): { total: number; better: Measured[]; same: Measured[]; less: Measured[]; fresh: string[] } {
  const all = [...arms.flatMap((a) => (a.trend ? [{ t: a.trend, fromSets: a.fromSets }] : [])), ...machines.map((t) => ({ t, fromSets: false }))], known = all.flatMap((x): Measured[] => (x.t.change === null ? [] : [{ ...x, change: x.t.change }])).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  return { total: known.length, better: known.filter((x) => x.change >= SAME), same: known.filter((x) => Math.abs(x.change) < SAME), less: known.filter((x) => x.change <= -SAME), fresh: all.filter((x) => x.t.change === null).map((x) => x.t.name) };
}
