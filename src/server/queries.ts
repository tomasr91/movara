import { and, asc, desc, eq, isNull, like, not, notLike, or, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db, schema as s } from "@/db";
import app from "$app/app.config";
import { toAims, toBodyAim, toRace } from "@/lib/domain/aims";
import { trusted, withEasy } from "@/lib/domain/fitness";
import { addDays } from "@/lib/domain/dates";
import type { ReportNote } from "@/lib/domain/report-notes";
import { NOTES_DAYS, type CoachView, type Note, type Notes } from "@/lib/domain/coach-notes";
import type { SessionTip } from "@/lib/domain/session-brief";
import type { CoachData } from "@/lib/domain/insights";
import { muscleKg, proteinFloor } from "@/lib/domain/body";
import { dayProtein } from "@/lib/domain/food-plan";
import type { LooseSet } from "@/lib/domain/loose-sets";
import type { StrengthTest } from "@/lib/domain/strength-tests";
import type { ActivityRow, Category, LiftSession, MuscleId, PaceUnit } from "@/lib/domain/types";
import type { Ctx } from "./context";

type Exec = Pick<typeof db, "select">;

const setTotals = new QueryBuilder().select({
  activityId: s.workouts.activityId,
  volume: sql<number>`sum(${s.workoutSets.weightKg} * ${s.workoutSets.reps}) filter (where not ${s.workoutSets.isWarmup})::float8`.as("volume"),
  sets: sql<number>`count(*) filter (where not ${s.workoutSets.isWarmup} and ${s.workoutSets.reps} > 0)::int`.as("sets"),
}).from(s.workouts)
  .innerJoin(s.workoutExercises, eq(s.workoutExercises.workoutId, s.workouts.id))
  .innerJoin(s.workoutSets, and(eq(s.workoutSets.workoutExerciseId, s.workoutExercises.id), eq(s.workoutSets.completed, true)))
  .groupBy(s.workouts.activityId).as("set_totals");

/** Sets die je zelf toevoegde. Ze staan als activiteit in de database, maar zijn nergens een sportmoment. */
const isLoose = sql<boolean>`coalesce(${s.activities.externalId}, '') like 'sets:%'`;

const activityColumns = {
  id: s.activities.id, date: s.activities.localDate, startedAt: s.activities.startedAt, category: s.activityTypes.category,
  typeId: s.activityTypes.id, typeName: s.activityTypes.name, icon: s.activityTypes.icon, paceUnit: s.activityTypes.paceUnit,
  title: s.activities.title, durationS: s.activities.durationS, distanceM: s.activities.distanceM, avgHr: s.activityMetrics.avgHr,
  vo2max: s.activityMetrics.vo2max, hrZones: s.activityMetrics.hrZones, splits: s.activityMetrics.splits, gpsOff: s.activityMetrics.gpsOff,
  elevationM: s.activityMetrics.elevationM, source: s.activitySources.kind, volumeKg: setTotals.volume, setCount: setTotals.sets, loose: isLoose,
};
const activityBase = (ex: Exec) => ex.select(activityColumns).from(s.activities)
  .innerJoin(s.activityTypes, eq(s.activityTypes.id, s.activities.typeId))
  .innerJoin(s.activitySources, eq(s.activitySources.id, s.activities.sourceId))
  .leftJoin(s.activityMetrics, eq(s.activityMetrics.activityId, s.activities.id))
  .leftJoin(setTotals, eq(setTotals.activityId, s.activities.id));
const toRow = (r: { startedAt: Date; category: string; paceUnit: string | null } & Omit<ActivityRow, "startedAt" | "category" | "paceUnit">): ActivityRow =>
  ({ ...r, startedAt: r.startedAt.toISOString(), category: r.category as Category, paceUnit: r.paceUnit as PaceUnit | null });

/** Alle meetellende sportmomenten, nieuwste eerst. Basis voor elke statistiek. */
export const sportActivities = cache(async (profileId: string): Promise<ActivityRow[]> =>
  (await activityBase(db).where(and(eq(s.activities.profileId, profileId), isNull(s.activities.deletedAt), isNull(s.activities.duplicateOf), eq(s.activities.countsAsSport, true), not(isLoose)))
    .orderBy(desc(s.activities.startedAt))).map(toRow));

/** Alles wat zichtbaar is in de lijst, dus ook dagelijkse beweging. */
export async function listedActivities(profileId: string) {
  return (await db.select({ ...activityColumns, countsAsSport: s.activities.countsAsSport, duplicateOf: s.activities.duplicateOf }).from(s.activities)
    .innerJoin(s.activityTypes, eq(s.activityTypes.id, s.activities.typeId))
    .innerJoin(s.activitySources, eq(s.activitySources.id, s.activities.sourceId))
    .leftJoin(s.activityMetrics, eq(s.activityMetrics.activityId, s.activities.id))
    .leftJoin(setTotals, eq(setTotals.activityId, s.activities.id))
    .where(and(eq(s.activities.profileId, profileId), isNull(s.activities.deletedAt)))
    .orderBy(desc(s.activities.startedAt))).map((r) => ({ ...toRow(r), countsAsSport: r.countsAsSport && !r.loose, duplicateOf: r.duplicateOf }));
}

export async function liftSessions(profileId: string, ex: Exec = db): Promise<LiftSession[]> {
  const rows = await ex.select({
    weId: s.workoutExercises.id, workoutId: s.workouts.id, activityId: s.activities.id, date: s.activities.localDate,
    exerciseId: s.exercises.id, slug: s.exercises.slug, name: s.exercises.name, loadType: s.exercises.loadType, compound: s.exercises.isCompound,
    increment: s.exercises.incrementKg, repMin: s.workoutExercises.repMin, repMax: s.workoutExercises.repMax, targetRir: s.workoutExercises.targetRir, loose: isLoose,
    weightKg: s.workoutSets.weightKg, reps: s.workoutSets.reps, rir: s.workoutSets.rir, isWarmup: s.workoutSets.isWarmup,
  }).from(s.workoutSets)
    .innerJoin(s.workoutExercises, eq(s.workoutExercises.id, s.workoutSets.workoutExerciseId))
    .innerJoin(s.workouts, eq(s.workouts.id, s.workoutExercises.workoutId))
    .innerJoin(s.activities, eq(s.activities.id, s.workouts.activityId))
    .innerJoin(s.exercises, eq(s.exercises.id, s.workoutExercises.exerciseId))
    .where(and(eq(s.workouts.profileId, profileId), eq(s.workouts.status, "completed"), isNull(s.activities.deletedAt), isNull(s.activities.duplicateOf), eq(s.workoutSets.completed, true)))
    .orderBy(asc(s.activities.startedAt), asc(s.workoutExercises.position), asc(s.workoutSets.setNumber));
  const muscles = await ex.select().from(s.exerciseMuscleGroups);
  const by = new Map<string, { primary: MuscleId[]; secondary: MuscleId[] }>();
  for (const m of muscles) {
    const e = by.get(m.exerciseId) ?? { primary: [], secondary: [] };
    e[m.role as "primary" | "secondary"].push(m.muscleId as MuscleId); by.set(m.exerciseId, e);
  }
  // Dezelfde oefening twee keer in één training telt als één sessie.
  const out = new Map<string, LiftSession>();
  for (const r of rows) {
    const key = `${r.workoutId}:${r.exerciseId}`;
    let l = out.get(key);
    if (!l) {
      l = {
        workoutId: r.workoutId, activityId: r.activityId, date: r.date, exerciseId: r.exerciseId, exerciseSlug: r.slug, exerciseName: r.name,
        bodyweight: r.loadType === "bodyweight", compound: r.compound, incrementKg: r.increment, primary: by.get(r.exerciseId)?.primary ?? [], secondary: by.get(r.exerciseId)?.secondary ?? [],
        repMin: r.repMin, repMax: r.repMax, targetRir: r.targetRir, loose: r.loose, sets: [],
      };
      out.set(key, l);
    }
    l.sets.push({ weightKg: r.weightKg, reps: r.reps, rir: r.rir, isWarmup: r.isWarmup });
  }
  return [...out.values()];
}
export const lifts = cache((profileId: string) => liftSessions(profileId));

export async function runsWithSplits(profileId: string, ex: Exec = db) {
  return (await ex.select({ ...activityColumns, volumeKg: sql<null>`null`, setCount: sql<null>`null`, splits: s.activityMetrics.splits }).from(s.activities)
    .innerJoin(s.activityTypes, eq(s.activityTypes.id, s.activities.typeId))
    .innerJoin(s.activitySources, eq(s.activitySources.id, s.activities.sourceId))
    .leftJoin(s.activityMetrics, eq(s.activityMetrics.activityId, s.activities.id))
    .where(and(eq(s.activities.profileId, profileId), eq(s.activityTypes.category, "run"), isNull(s.activities.deletedAt), isNull(s.activities.duplicateOf), eq(s.activities.countsAsSport, true)))
    .orderBy(asc(s.activities.startedAt))).map((r) => ({ ...toRow(r), splits: r.splits }));
}

export const records = cache((profileId: string) =>
  db.select({
    id: s.personalRecords.id, kind: s.personalRecords.kind, value: s.personalRecords.value, previous: s.personalRecords.previousValue, date: s.personalRecords.achievedOn,
    detail: s.personalRecords.detail, activityId: s.personalRecords.activityId, exerciseId: s.personalRecords.exerciseId, exerciseName: s.exercises.name,
  }).from(s.personalRecords).leftJoin(s.exercises, eq(s.exercises.id, s.personalRecords.exerciseId))
    .where(eq(s.personalRecords.profileId, profileId)).orderBy(desc(s.personalRecords.achievedOn), desc(s.personalRecords.id)));

/* ----------------------------------------------------------------- Voeding */

export const nutritionDays = cache(async (ctx: Ctx) => {
  const rows = await db.select({
    date: s.mealEntries.localDate, protein: sql<number>`sum(${s.mealEntries.protein})::float8`, kcal: sql<number | null>`sum(${s.mealEntries.kcal})::float8`,
    goal: s.dailyNutrition.proteinGoalG, calorieGoal: s.dailyNutrition.calorieGoal,
  }).from(s.mealEntries)
    .leftJoin(s.dailyNutrition, and(eq(s.dailyNutrition.profileId, s.mealEntries.profileId), eq(s.dailyNutrition.localDate, s.mealEntries.localDate)))
    .where(eq(s.mealEntries.profileId, ctx.profileId)).groupBy(s.mealEntries.localDate, s.dailyNutrition.proteinGoalG, s.dailyNutrition.calorieGoal).orderBy(asc(s.mealEntries.localDate));
  return rows.map((r) => { const top = r.date === ctx.today ? ctx.protein.top : (r.goal ?? ctx.protein.top); return { ...r, protein: dayProtein([r]), top, goal: proteinFloor(top) }; });
});

export const weightPoints = cache(async (profileId: string) =>
  (await db.select({ id: s.bodyWeights.id, date: s.bodyWeights.localDate, value: s.bodyWeights.weightKg, fat: s.bodyWeights.fatPct, lean: s.bodyWeights.leanKg, bone: s.bodyWeights.boneKg, water: s.bodyWeights.waterKg, bmr: s.bodyWeights.bmrKcal }).from(s.bodyWeights).where(eq(s.bodyWeights.profileId, profileId)).orderBy(asc(s.bodyWeights.localDate))));

const recoveryLogs = cache(async (profileId: string) =>
  db.select({ date: s.recoveryLogs.localDate, fatigue: s.recoveryLogs.fatigue, soreness: s.recoveryLogs.soreness, recovery: s.recoveryLogs.recovery, restingHr: s.recoveryLogs.restingHr, hrvMs: s.recoveryLogs.hrvMs })
    .from(s.recoveryLogs).where(eq(s.recoveryLogs.profileId, profileId)).orderBy(asc(s.recoveryLogs.localDate)));

const strengthTests = cache(async (profileId: string): Promise<StrengthTest[]> =>
  db.select({ exerciseId: s.exercises.id, exerciseSlug: s.exercises.slug, exerciseName: s.exercises.name, date: s.strengthTests.localDate, kg: s.strengthTests.kg }).from(s.strengthTests)
    .innerJoin(s.exercises, eq(s.exercises.id, s.strengthTests.exerciseId)).where(eq(s.strengthTests.profileId, profileId)).orderBy(asc(s.strengthTests.localDate)));

export const coachData = cache(async (ctx: Ctx): Promise<CoachData> => {
  const [activities, l, protein, weights, recovery, tests, g] = await Promise.all([sportActivities(ctx.profileId), lifts(ctx.profileId), nutritionDays(ctx), weightPoints(ctx.profileId), recoveryLogs(ctx.profileId), strengthTests(ctx.profileId), goals(ctx.profileId)]);
  return {
    today: ctx.today, goal: ctx.goal, aims: toAims(ctx.settings, toBodyAim(g.outcome), toRace(g.outcome)), food: app.food, easyHr: ctx.settings.easyHr, activities: withEasy(trusted(activities), ctx.settings.easyHr), lifts: l, tests, protein: protein.map((p) => ({ date: p.date, grams: p.protein, goal: p.goal })), proteinGoal: ctx.protein.grams,
    weights: weights.map((w) => ({ date: w.date, value: w.value, fat: w.fat, muscle: muscleKg(w) })), recovery,
  };
});

/* ---------------------------------------------------------------- Training */

export const ownOrShared = (col: typeof s.exercises.profileId | typeof s.activityTypes.profileId | typeof s.foods.profileId, profileId: string) => or(isNull(col), eq(col, profileId))!;

export const exerciseLibrary = cache(async (profileId: string) => {
  const rows = await db.query.exercises.findMany({ where: and(ownOrShared(s.exercises.profileId, profileId), isNull(s.exercises.archivedAt)), with: { muscles: true }, orderBy: asc(s.exercises.name) });
  return rows.map((e) => ({
    id: e.id, slug: e.slug, name: e.name, equipment: e.equipment, compound: e.isCompound, bodyweight: e.loadType === "bodyweight", incrementKg: e.incrementKg, instructions: e.instructions,
    alternatives: e.alternatives, own: e.profileId !== null,
    primary: e.muscles.filter((m) => m.role === "primary").map((m) => m.muscleId as MuscleId), secondary: e.muscles.filter((m) => m.role === "secondary").map((m) => m.muscleId as MuscleId),
  }));
});
export type LibraryExercise = Awaited<ReturnType<typeof exerciseLibrary>>[number];

/** Sets die je zelf toevoegde, van oud naar nieuw. */
export const looseSets = cache(async (profileId: string): Promise<LooseSet[]> =>
  db.select({ id: s.workoutSets.id, date: s.activities.localDate, exerciseId: s.exercises.id, name: s.exercises.name, equipment: s.exercises.equipment, weightKg: s.workoutSets.weightKg, reps: s.workoutSets.reps }).from(s.workoutSets)
    .innerJoin(s.workoutExercises, eq(s.workoutExercises.id, s.workoutSets.workoutExerciseId)).innerJoin(s.workouts, eq(s.workouts.id, s.workoutExercises.workoutId))
    .innerJoin(s.activities, eq(s.activities.id, s.workouts.activityId)).innerJoin(s.exercises, eq(s.exercises.id, s.workoutExercises.exerciseId))
    .where(and(eq(s.workouts.profileId, profileId), like(s.activities.externalId, "sets:%"), isNull(s.activities.deletedAt), eq(s.workoutSets.completed, true)))
    .orderBy(asc(s.activities.localDate), asc(s.workoutSets.id)));

export const activityTypes = cache((profileId: string) =>
  db.select().from(s.activityTypes).where(and(ownOrShared(s.activityTypes.profileId, profileId), isNull(s.activityTypes.archivedAt))).orderBy(asc(s.activityTypes.sortOrder), asc(s.activityTypes.name)));

/* ------------------------------------------------------------------- Doelen */

export const goals = cache(async (profileId: string) => {
  const [recurring, outcome] = await Promise.all([
    db.select().from(s.activityGoals).where(and(eq(s.activityGoals.profileId, profileId), isNull(s.activityGoals.archivedAt))).orderBy(asc(s.activityGoals.createdAt)),
    db.select({ goal: s.userGoals, exerciseName: s.exercises.name }).from(s.userGoals).leftJoin(s.exercises, eq(s.exercises.id, s.userGoals.exerciseId))
      .where(and(eq(s.userGoals.profileId, profileId), isNull(s.userGoals.archivedAt))).orderBy(asc(s.userGoals.createdAt)),
  ]);
  return { recurring, outcome: outcome.map((o) => ({ ...o.goal, exerciseName: o.exerciseName })) };
});

/* -------------------------------------------------------------------- Coach */

/** Punten voor de lange termijn hebben dit voor hun onderwerp in `topic`. */
export const LONG = "lang:";
/** De laatste bevindingen van de coach (`coach-notes.ts`), zolang ze nog over nu gaan. */
export const coachNotes = cache(async (profileId: string, today: string): Promise<CoachView> => {
  const list = await db.select().from(s.coachInsights).where(and(eq(s.coachInsights.profileId, profileId), eq(s.coachInsights.origin, "ai"), notLike(s.coachInsights.topic, `${BRIEF}%`), notLike(s.coachInsights.topic, `${REPORT}%`))).orderBy(desc(s.coachInsights.generatedOn), desc(s.coachInsights.priority));
  const pick = (long: boolean): Notes | null => {
    const own = list.filter((x) => x.topic.startsWith(LONG) === long && x.generatedOn > addDays(today, -NOTES_DAYS[long ? "long" : "week"])), on = own[0]?.generatedOn;
    return on ? { on, items: own.filter((x) => x.generatedOn === on).map((x) => ({ key: x.key, tone: x.tone as Note["tone"], topic: long ? x.topic.slice(LONG.length) : x.topic, title: x.title, measure: x.confidenceReason, bars: x.evidence.map((e) => ({ label: e.label, value: e.value, n: e.n ?? 0 })), observation: x.observation, step: x.nextStep, now: x.cause })) } : null;
  };
  return { week: pick(false), long: pick(true) };
});

/** Punten bij het verslag van één dag: de dag staat in `topic`, de soort in `confidence_reason`. */
export const REPORT = "verslag:";
export const reportNotes = cache(async (profileId: string, date: string): Promise<ReportNote[]> =>
  (await db.select().from(s.coachInsights).where(and(eq(s.coachInsights.profileId, profileId), eq(s.coachInsights.origin, "ai"), eq(s.coachInsights.topic, `${REPORT}${date}`))).orderBy(desc(s.coachInsights.priority)))
    .map((x) => ({ date, key: x.key, kind: x.confidenceReason as ReportNote["kind"], title: x.title, text: x.observation })));

/** Tips van Claude voor één training staan tussen de bevindingen, met de soort in `topic` en de dag waarop ze rusten in `confidence_reason`. */
export const BRIEF = "vooraf:";
export const sessionTips = cache(async (profileId: string): Promise<SessionTip[]> =>
  (await db.select().from(s.coachInsights).where(and(eq(s.coachInsights.profileId, profileId), eq(s.coachInsights.origin, "ai"), like(s.coachInsights.topic, `${BRIEF}%`))).orderBy(desc(s.coachInsights.priority)))
    .map((x) => ({ session: x.topic.slice(BRIEF.length) as SessionTip["session"], after: x.confidenceReason, key: x.key, title: x.title, text: x.observation })));
