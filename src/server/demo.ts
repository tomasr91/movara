import { DINNER } from "@/lib/domain/food-plan";
import "server-only";
import { eq, isNull } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { addDays, dayInZone, isoWeekday, zonedToUtc } from "@/lib/domain/dates";
import { round } from "@/lib/domain/strength";
import { uuidv7 } from "@/lib/uuid";
import { rebuildRecords } from "./records";
import { deleteProfile } from "./wipe";

const TZ = "Europe/Amsterdam", DAYS = 400;

/** Vaste willekeur, zodat de demo reproduceerbaar is. */
function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type PlanEx = [slug: string, sets: number, repMin: number, repMax: number, start: number, chance: number];
const PLANS: { name: string; weekday: number; exercises: PlanEx[] }[] = [
  { name: "Push", weekday: 1, exercises: [["bench-press", 4, 6, 10, 55, 0.6], ["incline-dumbbell-press", 3, 8, 12, 18, 0.5], ["overhead-press", 3, 6, 10, 32.5, 0.45], ["lateral-raise", 3, 12, 20, 7, 0.4], ["triceps-pushdown", 3, 10, 15, 20, 0.45]] },
  { name: "Pull", weekday: 3, exercises: [["pull-up", 4, 5, 10, 0, 0.25], ["barbell-row", 3, 6, 10, 50, 0.55], ["lat-pulldown", 3, 8, 12, 50, 0.4], ["face-pull", 3, 12, 20, 15, 0.35], ["barbell-curl", 3, 8, 12, 22.5, 0.4]] },
  { name: "Benen", weekday: 5, exercises: [["back-squat", 4, 5, 8, 70, 0.65], ["romanian-deadlift", 3, 8, 10, 60, 0.6], ["leg-press", 3, 10, 15, 110, 0.5], ["lying-leg-curl", 3, 10, 15, 35, 0.4]] },
];

/** Vult het demoprofiel. Bestaande demo-data wordt vervangen, echte data nooit geraakt. */
export async function fillDemo() {
  const today = dayInZone(new Date(), TZ), rand = rng(20261), between = (a: number, b: number) => a + rand() * (b - a), pick = <T,>(x: T[]) => x[Math.floor(rand() * x.length)];
  await db.transaction(async (tx) => {
    for (const p of await tx.select({ id: s.userProfiles.id }).from(s.userProfiles).where(eq(s.userProfiles.isDemo, true))) await deleteProfile(tx, p.id);
    const [{ id: profileId }] = await tx.insert(s.userProfiles).values({ isDemo: true, name: "Demo", birthYear: 1994, heightCm: 183, primaryGoal: "muscle" }).returning({ id: s.userProfiles.id });
    await tx.insert(s.userSettings).values({ profileId });
    const types = new Map((await tx.select().from(s.activityTypes).where(isNull(s.activityTypes.profileId))).map((t) => [t.slug, t.id]));
    const exs = new Map((await tx.select().from(s.exercises).where(isNull(s.exercises.profileId))).map((e) => [e.slug, e]));
    const foods = new Map((await tx.select().from(s.foods).where(isNull(s.foods.profileId))).map((f) => [f.slug!, f]));
    const src: Record<string, string> = {};
    for (const kind of ["manual", "workout", "file"]) { src[kind] = uuidv7(); await tx.insert(s.activitySources).values({ id: src[kind], profileId, kind }); }

    const acts: (typeof s.activities.$inferInsert)[] = [], metrics: (typeof s.activityMetrics.$inferInsert)[] = [], ws: (typeof s.workouts.$inferInsert)[] = [], wes: (typeof s.workoutExercises.$inferInsert)[] = [], sets: (typeof s.workoutSets.$inferInsert)[] = [];
    const add = (date: string, time: string, slug: string, durationS: number, o: { m?: number; hr?: number; up?: number; title?: string; source?: string; counts?: boolean; vo2?: number; splits?: { km: number; seconds: number; hr?: number }[] } = {}) => {
      const startedAt = zonedToUtc(date, time, TZ), id = uuidv7(startedAt.getTime());
      if (startedAt > new Date()) return null;
      acts.push({ id, profileId, typeId: types.get(slug)!, sourceId: src[o.source ?? "manual"], externalId: o.source === "file" ? `demo-${date}-${slug}` : null, title: o.title ?? null, startedAt, timezone: TZ, localDate: date, durationS: Math.round(durationS), distanceM: o.m ? Math.round(o.m) : null, countsAsSport: o.counts ?? true });
      metrics.push({ activityId: id, avgHr: o.hr ? Math.round(o.hr) : null, maxHr: o.hr ? Math.round(o.hr + between(12, 24)) : null, elevationM: o.up ? Math.round(o.up) : null, splits: o.splits ?? null, vo2max: o.vo2 ?? null, hrZones: o.splits ? { seconds: [97, 116, 135, 154, 174].map((lo, k, z) => o.splits!.filter((x) => (x.hr ?? 0) >= lo && (x.hr ?? 0) < (z[k + 1] ?? 999)).reduce((n, x) => n + x.seconds, 0)), easy: 134 } : null });
      return { id, startedAt };
    };

    const planIds: string[] = [];
    for (const p of PLANS) {
      const [r] = await tx.insert(s.workoutPlans).values({ profileId, name: p.name, weekdays: [p.weekday] }).returning({ id: s.workoutPlans.id });
      planIds.push(r.id);
      await tx.insert(s.workoutPlanExercises).values(p.exercises.map(([slug, n, repMin, repMax], position) => ({ planId: r.id, exerciseId: exs.get(slug)!.id, position, sets: n, repMin, repMax, targetRir: 1 })));
    }
    const state = new Map(PLANS.flatMap((p) => p.exercises.map(([slug, , min, , start]) => [slug, { w: start, r: min }] as [string, { w: number; r: number }])));

    for (let i = DAYS; i >= 0; i--) {
      const date = addDays(today, -i), wd = isoWeekday(date), t = 1 - i / DAYS, holiday = i > 146 && i < 159;
      const pi = PLANS.findIndex((p) => p.weekday === wd);
      if (pi >= 0 && !holiday && rand() > 0.1) {
        const p = PLANS[pi], dur = between(52, 76) * 60, a = add(date, wd === 5 ? "17:30" : "18:15", "krachttraining", dur, { title: p.name, source: "workout", hr: between(108, 124) });
        if (a) {
          const wid = uuidv7(a.startedAt.getTime());
          ws.push({ id: wid, profileId, activityId: a.id, planId: planIds[pi], name: p.name, status: "completed", startedAt: a.startedAt, finishedAt: new Date(a.startedAt.getTime() + dur * 1000) });
          p.exercises.forEach(([slug, n, repMin, repMax, , chance], position) => {
            const e = exs.get(slug)!, st = state.get(slug)!, id = uuidv7(a.startedAt.getTime());
            // Bench press staat de laatste zeven weken stil: zo is de stagnatieanalyse te zien.
            const frozen = slug === "bench-press" && i < 50;
            if (!frozen && rand() < chance * (1.15 - t * 0.55)) { if (st.r >= repMax && e.loadType === "weight") { st.w = round(st.w + e.incrementKg, 2); st.r = repMin; } else st.r = Math.min(repMax + (e.loadType === "bodyweight" ? 3 : 0), st.r + 1); }
            wes.push({ id, workoutId: wid, exerciseId: e.id, position, targetSets: n, repMin, repMax, targetRir: 1 });
            if (position === 0 && st.w > 0) sets.push({ workoutExerciseId: id, setNumber: 1, weightKg: Math.round(st.w * 0.6 / 2.5) * 2.5, reps: 8, isWarmup: true, completed: true });
            const off = position === 0 && st.w > 0 ? 1 : 0;
            for (let k = 0; k < n; k++) sets.push({ workoutExerciseId: id, setNumber: k + 1 + off, weightKg: st.w, reps: Math.max(1, st.r - Math.floor(k * between(0.3, 0.9))), rir: rand() < 0.75 ? Math.round(between(0, 2)) : null, completed: true });
          });
        }
      }
      const run = (km: number, base: number, title?: string) => {
        const pace = base - 38 * t + between(-9, 9), full = Math.floor(km), hr = between(146, 158) - 5 * t;
        const splits = Array.from({ length: full }, (_, k) => ({ km: 1, seconds: Math.round(pace + between(-10, 10)), hr: Math.round(hr + k * 0.8) }));
        const rest = round(km - full, 2);
        if (rest > 0.1) splits.push({ km: rest, seconds: Math.round(pace * rest), hr: Math.round(hr + 5) });
        add(date, wd === 7 ? "09:45" : "07:10", "hardlopen", splits.reduce((x, y) => x + y.seconds, 0), { m: km * 1000, hr, up: between(8, 45), title, source: "file", vo2: round(44 + 4 * t + (i % 5) * 0.15, 1), splits });
      };
      if (wd === 2 && rand() > 0.22 && !holiday) run(round(between(4.6, 6.4) + t * 1.4, 2), 366);
      if (wd === 7 && rand() > 0.35 && !holiday) run(round(between(7.5, 10.5) + t * 3, 2), 378, "Lange duurloop");
      if ((wd === 2 || wd === 4) && !holiday && i % 5) for (const time of ["08:10", "17:05"]) add(date, time, "woon-werk-elektrisch", 1560 + (i % 7) * 30, { m: 9400, counts: false });
      if (wd === 6) {
        const r = rand();
        if (r < 0.34) { const km = between(9, 17); add(date, "10:30", "lange-wandeling", km * 11.6 * 60, { m: km * 1000, up: between(20, 120), title: pick(["Kromme Rijn", "Amerongse Berg", "Lage Vuursche", "Rondje Kasteel de Haar"]) }); }
        else if (r < 0.62) { const km = between(28, 64); add(date, "11:00", "fietsen", km / between(24, 28) * 3600, { m: km * 1000, hr: between(128, 142), up: between(60, 210) }); }
        else if (r < 0.8) add(date, "14:00", "padel", 5400, { hr: between(125, 138) });
      }
      if (wd === 4 && rand() < 0.24) add(date, "20:00", "zwemmen", between(35, 50) * 60, { m: Math.round(between(60, 84)) * 25 });
      if (wd === 4 && rand() < 0.35) add(date, "12:35", "wandelen", between(28, 45) * 60, { m: between(2400, 3900) });
      if (holiday && rand() > 0.35) { const km = between(11, 19); add(date, "09:00", "bergwandelen", km * 17 * 60, { m: km * 1000, up: between(500, 1150), hr: between(112, 126), title: "Dolomieten" }); }
      if (wd !== 6 && rand() < 0.12) add(date, "13:10", "wandelen", between(9, 15) * 60, { m: between(700, 1200), counts: false });
    }

    const batch = async <T,>(rows: T[], fn: (r: T[]) => Promise<unknown>) => { for (let i = 0; i < rows.length; i += 1000) await fn(rows.slice(i, i + 1000)); };
    await batch(acts, (r) => tx.insert(s.activities).values(r)); await batch(metrics, (r) => tx.insert(s.activityMetrics).values(r));
    await batch(ws, (r) => tx.insert(s.workouts).values(r)); await batch(wes, (r) => tx.insert(s.workoutExercises).values(r)); await batch(sets, (r) => tx.insert(s.workoutSets).values(r));

    const weights: (typeof s.bodyWeights.$inferInsert)[] = [], sleep: (typeof s.sleepRecords.$inferInsert)[] = [], logs: (typeof s.recoveryLogs.$inferInsert)[] = [], entries: (typeof s.mealEntries.$inferInsert)[] = [], goals: (typeof s.dailyNutrition.$inferInsert)[] = [], steps: (typeof s.dailyMovement.$inferInsert)[] = [];
    for (let i = DAYS; i >= 0; i--) {
      const localDate = addDays(today, -i), t = 1 - i / DAYS, kg = 77.4 + 3.6 * Math.min(1, t * 1.12);
      if (rand() < 0.55) {
        const weightKg = round(kg + between(-0.6, 0.6), 1), fatPct = i < 90 ? round(17.4 + Math.sin(i) * 0.7, 1) : null, leanKg = fatPct && round(weightKg * (1 - fatPct / 100), 2);
        weights.push({ profileId, localDate, weightKg, fatPct, leanKg, boneKg: leanKg && round(leanKg * 0.052, 2), waterKg: leanKg && round(leanKg * 0.7, 2), bmrKcal: leanKg && Math.round(370 + 21.6 * leanKg) });
      }
      if (i < 200 && rand() < 0.86) { const m = Math.round(between(385, 480) - (i < 9 ? 30 : 0)); sleep.push({ profileId, localDate, minutes: m, quality: Math.min(5, Math.max(1, Math.round((m - 330) / 35))) }); }
      if (i < 200 && rand() < 0.6) logs.push({ profileId, localDate, fatigue: Math.round(between(1.6, 3.8)), soreness: Math.round(between(1, 4)), recovery: Math.round(between(2.5, 4.6)), restingHr: Math.round(54 - 3 * t + between(-2, 2)), hrvMs: Math.round(58 + 6 * t + between(-7, 7)) });
      steps.push({ profileId, localDate, steps: Math.round(between(4200, 11_500)) });
      if (i < 150 && rand() < 0.9) {
        const eat = (slug: string, g: number) => { const f = foods.get(slug)!, x = (v: number | null) => (v === null ? null : round((v * g) / 100, 1)); entries.push({ profileId, localDate, foodId: f.id, name: f.name, grams: g, protein: x(f.protein)!, kcal: x(f.kcal), carbs: x(f.carbs), fat: x(f.fat), createdAt: new Date(zonedToUtc(localDate, "08:00", TZ).getTime() + entries.length % 9 * 60_000) }); };
        eat("havermout", 60); eat("halfvolle-melk", 200); eat("volkorenbrood", 140); eat(pick(["kaas-48", "achterham", "pindakaas"]), 40);
        // In het weekend is het avondeten kleiner en schieten kwark en whey er vaak bij in. Zo is er op elke datum een patroon te zien.
        const weekend = isoWeekday(localDate) > 5;
        // Vandaag is nog niet compleet: het avondeten volgt nog.
        if (i > 0) { const usual = pick([30, 30, 45]), protein = weekend ? 15 : usual; entries.push({ profileId, localDate, name: DINNER, protein, kcal: 450 + protein * 6, carbs: 65, fat: 20, createdAt: zonedToUtc(localDate, "18:30", TZ) }); }
        if (rand() < (weekend ? 0.1 : 0.9)) eat("magere-kwark", 250);
        if (rand() < (weekend ? 0.1 : 0.5)) eat("whey-eiwitpoeder", 30);
        if (rand() < 0.35) eat("ei", 110);
        if (rand() < 0.5) eat("ongezouten-gemengde-noten", 25);
        goals.push({ profileId, localDate, proteinGoalG: Math.round((kg * 1.8) / 5) * 5 });
      }
    }
    await batch(weights, (r) => tx.insert(s.bodyWeights).values(r)); await batch(sleep, (r) => tx.insert(s.sleepRecords).values(r)); await batch(logs, (r) => tx.insert(s.recoveryLogs).values(r));
    await batch(steps, (r) => tx.insert(s.dailyMovement).values(r)); await batch(entries, (r) => tx.insert(s.mealEntries).values(r)); await batch(goals, (r) => tx.insert(s.dailyNutrition).values(r));
    // Krachtmetingen zoals EGYM die elke vijf weken doet. De leg extension staat stil, zodat dat signaal te zien is.
    const tested = [["leg-press", 168, 231], ["lat-pulldown", 92, 113], ["chest-press-machine", 74, 83], ["seated-leg-curl", 71, 90], ["leg-extension", 118, 121]] as const;
    await tx.insert(s.strengthTests).values(tested.flatMap(([slug, a, b]) => Array.from({ length: 9 }, (_, k) => ({ profileId, exerciseId: exs.get(slug)!.id, localDate: addDays(today, -(8 - k) * 35 - 4), kg: slug === "leg-extension" && k > 4 ? 129 - k : Math.round(a + ((b - a) * k) / 8 + between(-1.5, 1.5)) }))));
    for (let m = 12; m >= 0; m--) {
      const t = 1 - m / 12, localDate = addDays(today, -m * 30 - 2);
      await tx.insert(s.bodyMeasurements).values(([["waist", 84.5, 0.4], ["chest", 99, 3.8], ["arm", 34.2, 1.9], ["thigh", 56.5, 2.4]] as const).map(([kind, a, d]) => ({ profileId, localDate, kind, valueCm: round(a + d * t + between(-0.3, 0.3), 1) })));
    }
    for (const slug of ["magere-kwark", "whey-eiwitpoeder", "havermout", "kipfilet"]) await tx.insert(s.foodFavorites).values({ profileId, foodId: foods.get(slug)!.id });
    const [meal] = await tx.insert(s.meals).values({ profileId, name: "Ontbijt met kwark" }).returning({ id: s.meals.id });
    await tx.insert(s.mealItems).values([["magere-kwark", 250], ["muesli", 45], ["blauwe-bessen", 75]].map(([slug, grams]) => ({ mealId: meal.id, foodId: foods.get(slug as string)!.id, grams: grams as number })));
    await tx.insert(s.activityGoals).values([{ profileId, category: "strength", metric: "count", period: "week", target: 3 }, { profileId, category: "run", metric: "count", period: "week", target: 2 }, { profileId, category: "walk", metric: "distance_km", period: "month", target: 40 }]);
    await tx.insert(s.userGoals).values([{ profileId, kind: "lift_1rm", exerciseId: exs.get("back-squat")!.id, target: 130, startValue: 82 }, { profileId, kind: "body_weight", target: 82, startValue: 77.4 }, { profileId, kind: "run_pace", target: 315, distanceM: 5000, startValue: 370 }]);
    await tx.insert(s.coachRecommendations).values([{ profileId, title: "Triceps", action: "Triceps pushdown, 2x per training", metric: "sets:triceps", baseline: 1.5, startedOn: addDays(today, -13), evaluateOn: addDays(today, 8) }]);
    await rebuildRecords(tx, profileId);
  }, { isolationLevel: "read committed" });
}
