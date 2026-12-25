import { addDays, weekStart } from "./dates";
import { MUSCLE_IDS, type LiftSession, type MuscleId, type SetRow } from "./types";

/** Boven 12 herhalingen wordt een 1RM-schatting onbetrouwbaar. */
export const E1RM_MAX_REPS = 12;
export const SECONDARY_SET_FACTOR = 0.5;

export const round = (n: number, d = 1) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;
export const workSets = (s: { sets: SetRow[] }) => s.sets.filter((x) => !x.isWarmup && x.reps > 0);

/** Epley. Geeft null als de set zich niet leent voor een schatting. */
export function e1rm(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > E1RM_MAX_REPS) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

/** Gewicht × herhalingen, zonder warming-up. Bij lichaamsgewicht telt alleen extra gewicht. */
export const volume = (sets: SetRow[]) =>
  sets.reduce((sum, s) => (s.isWarmup ? sum : sum + s.weightKg * s.reps), 0);

export type LiftSummary = {
  topWeight: number; topReps: number; totalReps: number; volume: number; e1rm: number | null; sets: number;
};
export function summarize(session: LiftSession): LiftSummary {
  const sets = workSets(session);
  const est = session.bodyweight ? [] : sets.map((s) => e1rm(s.weightKg, s.reps)).filter((x): x is number => x !== null);
  return {
    topWeight: Math.max(0, ...sets.map((s) => s.weightKg)),
    topReps: Math.max(0, ...sets.map((s) => s.reps)),
    totalReps: sets.reduce((n, s) => n + s.reps, 0),
    volume: volume(session.sets),
    e1rm: est.length ? Math.max(...est) : null,
    sets: sets.length,
  };
}

/** De maat waarop we vooruitgang volgen: 1RM-schatting, of herhalingen bij lichaamsgewicht. */
export function performance(session: LiftSession): number | null {
  const s = summarize(session);
  if (!s.sets) return null;
  if (session.bodyweight) return s.topWeight > 0 ? null : s.topReps;
  return s.e1rm;
}

/* ------------------------------------------------------- Persoonlijke records */

export type RecordKind = "weight" | "reps" | "e1rm";
export type LiftRecord = {
  kind: RecordKind; exerciseId: string; activityId: string; date: string;
  value: number; previous: number | null; detail: string;
};

/**
 * Loopt chronologisch door alle trainingen. De eerste keer is een nulmeting
 * (previous = null), daarna telt alleen een echte verbetering.
 */
export function liftRecords(sessions: LiftSession[]): LiftRecord[] {
  const best = new Map<string, number>();
  const out: LiftRecord[] = [];
  const fmt = (n: number) => String(round(n, 2)).replace(".", ",");
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.workoutId.localeCompare(b.workoutId))) {
    const sets = workSets(s);
    const candidates: { kind: RecordKind; value: number; detail: string }[] = [];
    if (s.bodyweight) {
      const top = sets.reduce<SetRow | null>((a, b) => (!a || b.reps > a.reps ? b : a), null);
      if (top) candidates.push({ kind: "reps", value: top.reps, detail: `${top.reps} herhalingen` });
    }
    const weighted = sets.filter((x) => x.weightKg > 0);
    const heavy = weighted.reduce<SetRow | null>((a, b) => (!a || b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a), null);
    if (heavy) candidates.push({ kind: "weight", value: heavy.weightKg, detail: `${fmt(heavy.weightKg)} kg × ${heavy.reps}` });
    if (!s.bodyweight) {
      let topE: { v: number; set: SetRow } | null = null;
      for (const x of weighted) {
        const v = e1rm(x.weightKg, x.reps);
        if (v !== null && (!topE || v > topE.v)) topE = { v, set: x };
      }
      if (topE) candidates.push({ kind: "e1rm", value: round(topE.v, 1), detail: `uit ${fmt(topE.set.weightKg)} kg × ${topE.set.reps}` });
    }
    for (const c of candidates) {
      const key = `${s.exerciseId}:${c.kind}`;
      const prev = best.get(key) ?? null;
      if (prev !== null && c.value <= prev) continue;
      best.set(key, c.value);
      out.push({ ...c, exerciseId: s.exerciseId, activityId: s.activityId, date: s.date, previous: prev });
    }
  }
  return out;
}

/* ------------------------------------------------------ Progressieve overload */

export type Suggestion = {
  kind: "first" | "add_rep" | "add_weight" | "hold" | "review";
  title: string; reason: string; weightKg: number | null; reps: number | null;
};

const kg = (n: number) => `${String(round(n, 2)).replace(".", ",")} kg`;

/**
 * Dubbele progressie: eerst herhalingen binnen de rep-range, dan pas gewicht.
 * `history` is chronologisch (oud naar nieuw) en gaat over één oefening.
 */
export function suggest(
  history: LiftSession[],
  target: { repMin: number; repMax: number; targetRir: number | null; targetWeightKg?: number | null },
): Suggestion {
  const last = history.at(-1);
  const sets = last ? workSets(last) : [];
  if (!last || !sets.length) {
    const w = target.targetWeightKg ?? null;
    return {
      kind: "first", title: w ? `Start met ${kg(w)}` : "Kies een gewicht dat je netjes haalt", weightKg: w, reps: target.repMin,
      reason: `Eerste keer. Mik op ${target.repMin} tot ${target.repMax} herhalingen en houd er een paar over.`,
    };
  }
  const top = Math.max(...sets.map((s) => s.weightKg));
  const main = sets.filter((s) => s.weightKg === top);
  const rirs = main.map((s) => s.rir).filter((r): r is number => r !== null);
  const avgRir = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null;
  const minReps = Math.min(...main.map((s) => s.reps));

  if (stagnation(history)?.stalled) {
    return {
      kind: "review", title: "Evalueer deze oefening", weightKg: top, reps: minReps,
      reason: "Al minstens vier weken geen vooruitgang. Overweeg een andere rep-range, een extra set of een lichtere week.",
    };
  }
  const nearFailure = avgRir !== null && avgRir < (target.targetRir ?? 1) - 0.5;
  if (main.length >= Math.min(2, sets.length) && main.every((s) => s.reps >= target.repMax)) {
    if (nearFailure) {
      return { kind: "hold", title: `Herhaal ${kg(top)}`, weightKg: top, reps: target.repMax,
        reason: `Je haalde overal ${target.repMax}, maar zat dichter op je grens dan gepland. Maak het eerst iets makkelijker.` };
    }
    if (last.bodyweight && top === 0) {
      return { kind: "add_rep", title: "Eén herhaling extra", weightKg: 0, reps: minReps + 1,
        reason: `Alle sets zaten op of boven ${target.repMax}. Voeg herhalingen of extra gewicht toe.` };
    }
    const next = round(top + last.incrementKg, 2);
    return { kind: "add_weight", title: `Verhoog naar ${kg(next)}`, weightKg: next, reps: target.repMin,
      reason: `Je haalde in alle sets ${target.repMax} herhalingen. Begin weer rond de ${target.repMin}.` };
  }
  if (main.some((s) => s.reps < target.repMin)) {
    return { kind: "hold", title: `Houd ${kg(top)} aan`, weightKg: top, reps: target.repMin,
      reason: `Nog niet alle sets halen ${target.repMin} herhalingen. Bouw eerst op dit gewicht op.` };
  }
  return { kind: "add_rep", title: "Eén herhaling extra", weightKg: top, reps: minReps + 1,
    reason: `Je zit binnen ${target.repMin} tot ${target.repMax}. Probeer je zwakste set één herhaling verder te brengen.` };
}

/* ----------------------------------------------------------------- Stagnatie */

export type Stagnation = { stalled: boolean; days: number; best: number; bestDate: string; sessions: number; sinceBest: number };

/**
 * Stagnatie = al 28 dagen of langer geen betere prestatie, terwijl er in die
 * tijd wel minstens drie keer op de oefening is getraind.
 */
export function stagnation(history: LiftSession[], minDays = 28, minSessions = 3): Stagnation | null {
  const pts = history
    .map((s) => ({ date: s.date, v: performance(s) }))
    .filter((p): p is { date: string; v: number } => p.v !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length < 4) return null;
  let best = pts[0];
  // Een half procent speling: afrondingsruis is geen vooruitgang.
  for (const p of pts) if (p.v > best.v * 1.005) best = p;
  const last = pts.at(-1)!;
  const days = Math.round((Date.parse(last.date) - Date.parse(best.date)) / 86_400_000);
  const sinceBest = pts.filter((p) => p.date > best.date).length;
  return { stalled: days >= minDays && sinceBest >= minSessions, days, best: best.v, bestDate: best.date, sessions: pts.length, sinceBest };
}

/** Verschil tussen de beste prestatie in de laatste en de eerste 4 weken van een venster. */
export function progress(history: LiftSession[], today: string, windowDays = 84) {
  const from = addDays(today, -windowDays);
  const pts = history.map((s) => ({ date: s.date, v: performance(s) })).filter((p): p is { date: string; v: number } => p.v !== null && p.date >= from);
  if (pts.length < 4) return null;
  const first = pts[0].date;
  const early = pts.filter((p) => p.date <= addDays(first, 14));
  const late = pts.filter((p) => p.date >= addDays(pts.at(-1)!.date, -14) && !early.includes(p));
  if (!late.length) return null;
  const a = Math.max(...early.map((p) => p.v)), b = Math.max(...late.map((p) => p.v));
  return { from: a, to: b, change: (b - a) / a, sessions: pts.length };
}

/* ------------------------------------------------------------- Spiergroepen */

export type MuscleStat = {
  muscle: MuscleId; sets: number; directSets: number; volume: number;
  /** Aantal verschillende trainingen waarin de spiergroep direct is getraind. */
  sessions: number;
};

/** Een set telt volledig voor primaire en half voor secundaire spiergroepen. */
export function muscleStats(sessions: LiftSession[]): Record<MuscleId, MuscleStat> {
  const out = Object.fromEntries(MUSCLE_IDS.map((m) => [m, { muscle: m, sets: 0, directSets: 0, volume: 0, sessions: 0 }])) as Record<MuscleId, MuscleStat>;
  const seen = new Map<MuscleId, Set<string>>();
  for (const s of sessions) {
    const n = workSets(s).length;
    if (!n) continue;
    const v = volume(s.sets);
    for (const m of s.primary) {
      out[m].sets += n; out[m].directSets += n; out[m].volume += v;
      (seen.get(m) ?? seen.set(m, new Set()).get(m)!).add(s.workoutId);
    }
    for (const m of s.secondary) { out[m].sets += n * SECONDARY_SET_FACTOR; out[m].volume += v * SECONDARY_SET_FACTOR; }
  }
  for (const [m, set] of seen) out[m].sessions = set.size;
  return out;
}

/** Gemiddeld aantal sets per week over de laatste `weeks` volledige weken. */
export function weeklyMuscleSets(sessions: LiftSession[], today: string, weeks = 4) {
  const end = weekStart(today), start = addDays(end, -7 * weeks);
  const stats = muscleStats(sessions.filter((s) => s.date >= start && s.date < end));
  return Object.fromEntries(MUSCLE_IDS.map((m) => [m, {
    sets: round(stats[m].sets / weeks, 1), direct: round(stats[m].directSets / weeks, 1),
    frequency: round(stats[m].sessions / weeks, 1), volume: Math.round(stats[m].volume / weeks),
  }])) as Record<MuscleId, { sets: number; direct: number; frequency: number; volume: number }>;
}

/** Richtlijn voor spiergroei: ongeveer 10 tot 20 sets per spiergroep per week. */
export const SETS_LOW = 10;
export const SETS_HIGH = 20;
export const setZone = (n: number) => (n === 0 ? "none" : n < 6 ? "low" : n < SETS_LOW ? "below" : n <= SETS_HIGH ? "target" : "high");
