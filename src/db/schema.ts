/**
 * Movara datamodel. Zie docs/DATAMODEL.md voor het ERD en de afwegingen.
 *
 * Uitgangspunten:
 *  - Alles hangt aan een profiel. Demo-data staat in een eigen profiel (is_demo).
 *  - Tijdstippen zijn timestamptz; `local_date` legt de kalenderdag vast in de
 *    tijdzone waarin de activiteit plaatsvond, zodat weken en maanden stabiel blijven.
 *  - Alleen `personal_records` is afgeleide data; die tabel is op elk moment
 *    volledig te herbouwen uit de ruwe tabellen.
 */
import { relations, sql } from "drizzle-orm";
import {
  boolean, check, customType, date, index, integer, jsonb, numeric, pgTable,
  primaryKey, smallint, text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { QuickFood } from "@/lib/domain/quick-foods";
import { uuidv7 } from "@/lib/uuid";

const id = () => uuid("id").primaryKey().$defaultFn(uuidv7);
const num = (name: string, precision = 8, scale = 2) => numeric(name, { precision, scale, mode: "number" });
const ts = (name: string) => timestamp(name, { withTimezone: true });
const day = (name: string) => date(name, { mode: "string" });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () => ts("updated_at").notNull().defaultNow().$onUpdate(() => new Date());
const bytea = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });

/* ------------------------------------------------------------- Gebruiker */

export const userProfiles = pgTable("user_profiles", {
  id: id(),
  name: text("name").notNull().default(""),
  isDemo: boolean("is_demo").notNull().default(false),
  birthYear: smallint("birth_year"),
  heightCm: num("height_cm", 5, 1),
  primaryGoal: text("primary_goal").notNull().default("muscle"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  // Precies één echt profiel en één demoprofiel.
  uniqueIndex("user_profiles_is_demo_uq").on(t.isDemo),
  check("user_profiles_goal_ck", sql`${t.primaryGoal} in ('muscle','strength','fat_loss','maintain','endurance')`),
]).enableRLS();

export const userSettings = pgTable("user_settings", {
  profileId: uuid("profile_id").primaryKey().references(() => userProfiles.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("Europe/Amsterdam"),
  walkMinMinutes: smallint("walk_min_minutes").notNull().default(20),
  walkMinKm: num("walk_min_km", 4, 1).notNull().default(1.5),
  longWalkKm: num("long_walk_km", 4, 1).notNull().default(8),
  proteinMode: text("protein_mode").notNull().default("auto"),
  proteinPerKg: num("protein_per_kg", 3, 2),
  proteinManualG: smallint("protein_manual_g"),
  trackCalories: boolean("track_calories").notNull().default(false),
  calorieGoal: smallint("calorie_goal"),
  defaultRestSeconds: smallint("default_rest_seconds").notNull().default(120),
  aiEnabled: boolean("ai_enabled").notNull().default(true),
  /** Weekdoel: zo vaak kracht en cardio per week. */
  weekStrength: smallint("week_strength").notNull().default(2),
  weekCardio: smallint("week_cardio").notNull().default(1),
  /** Onder deze hartslag loop je rustig. Leeg betekent: de zones van Garmin. */
  easyHr: smallint("easy_hr"),
  /** Spieren met de nadruk. Leeg betekent: de beginstand uit `aims.ts`. Een lege lijst betekent: alles even belangrijk. */
  focusMuscles: jsonb("focus_muscles").$type<string[]>(),
  weekMinutes: smallint("week_minutes").notNull().default(60),
  maxReps: smallint("max_reps").notNull().default(10),
  /** Snelknoppen op Home. Leeg betekent: de beginstand uit `quick-foods.ts`. */
  quickFoods: jsonb("quick_foods").$type<QuickFood[]>(),
  updatedAt: updatedAt(),
}, (t) => [
  check("user_settings_protein_ck", sql`${t.proteinMode} in ('auto','manual')`),
]).enableRLS();

/** Uitkomstdoelen: gewicht, krachtrecord, loopafstand, looptempo of VO2 max. */
export const userGoals = pgTable("user_goals", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  exerciseId: uuid("exercise_id").references(() => exercises.id, { onDelete: "cascade" }),
  /** kg, procent, meter of seconden per km, afhankelijk van `kind`. */
  target: num("target", 10, 2).notNull(),
  startValue: num("start_value", 10, 2),
  /** Minimale afstand in meters bij een tempodoel. */
  distanceM: integer("distance_m"),
  deadline: day("deadline"),
  achievedOn: day("achieved_on"),
  archivedAt: ts("archived_at"),
  createdAt: createdAt(),
}, (t) => [
  index("user_goals_profile_idx").on(t.profileId),
  index("user_goals_exercise_idx").on(t.exerciseId),
  check("user_goals_kind_ck", sql`${t.kind} in ('body_weight','lift_1rm','run_distance','run_pace','vo2max','muscle_mass','body_fat')`),
  check("user_goals_target_ck", sql`${t.target} > 0`),
]).enableRLS();

/* ------------------------------------------------------ Sportactiviteiten */

export const activityTypes = pgTable("activity_types", {
  id: id(),
  /** null = standaardsport, anders eigen sport van dit profiel. */
  profileId: uuid("profile_id").references(() => userProfiles.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  icon: text("icon").notNull().default("activity"),
  hasDistance: boolean("has_distance").notNull().default(false),
  hasElevation: boolean("has_elevation").notNull().default(false),
  /** Hoe snelheid getoond wordt. */
  paceUnit: text("pace_unit"),
  /** Dagelijkse beweging: wel bewaard, telt nooit als sportmoment. */
  isDailyMovement: boolean("is_daily_movement").notNull().default(false),
  sortOrder: smallint("sort_order").notNull().default(100),
  archivedAt: ts("archived_at"),
}, (t) => [
  unique("activity_types_slug_uq").on(t.profileId, t.slug).nullsNotDistinct(),
  index("activity_types_profile_idx").on(t.profileId),
  check("activity_types_category_ck", sql`${t.category} in ('strength','run','walk','ride','swim','other')`),
  check("activity_types_pace_ck", sql`${t.paceUnit} is null or ${t.paceUnit} in ('min_km','km_h','min_100m')`),
]).enableRLS();

export const activitySources = pgTable("activity_sources", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  status: text("status").notNull().default("idle"),
  lastSyncAt: ts("last_sync_at"),
  lastResult: text("last_result"),
  lastError: text("last_error"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("activity_sources_kind_uq").on(t.profileId, t.kind),
  check("activity_sources_kind_ck", sql`${t.kind} in ('manual','workout','file','garmin','commit','apple_health','health_connect','api')`),
  check("activity_sources_status_ck", sql`${t.status} in ('idle','syncing','ok','error')`),
]).enableRLS();

export const activities = pgTable("activities", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  typeId: uuid("type_id").notNull().references(() => activityTypes.id),
  sourceId: uuid("source_id").notNull().references(() => activitySources.id),
  externalId: text("external_id"),
  title: text("title"),
  startedAt: ts("started_at").notNull(),
  timezone: text("timezone").notNull(),
  localDate: day("local_date").notNull(),
  durationS: integer("duration_s").notNull(),
  distanceM: integer("distance_m"),
  notes: text("notes"),
  /** Telt mee als sportmoment (dagelijkse beweging en korte wandelingen niet). */
  countsAsSport: boolean("counts_as_sport").notNull().default(true),
  /** Vermoedelijk dubbel met deze activiteit; telt niet mee tot beoordeeld. */
  duplicateOf: uuid("duplicate_of"),
  duplicateReviewed: boolean("duplicate_reviewed").notNull().default(false),
  /** Handmatig gecorrigeerd: een volgende sync overschrijft deze niet. */
  editedAt: ts("edited_at"),
  deletedAt: ts("deleted_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("activities_external_uq").on(t.sourceId, t.externalId),
  index("activities_profile_date_idx").on(t.profileId, t.localDate).where(sql`${t.deletedAt} is null`),
  index("activities_type_idx").on(t.typeId),
  index("activities_duplicate_idx").on(t.duplicateOf).where(sql`${t.duplicateOf} is not null`),
  check("activities_duration_ck", sql`${t.durationS} > 0 and ${t.durationS} <= 172800`),
  check("activities_distance_ck", sql`${t.distanceM} is null or (${t.distanceM} >= 0 and ${t.distanceM} <= 1000000)`),
]).enableRLS();

export type Split = { km: number; seconds: number; hr?: number };

/** Seconden per hartslagzone (1 tot en met 5). `easy` is de hoogste hartslag van zone 2, als die bekend is. `beats` is de tijd per hartslag, vanaf `from`. */
export type HrZones = { seconds: number[]; easy?: number; beats?: { from: number; seconds: number[] } };

/** Gemeten waarden, 1-op-1 met een activiteit. Tempo en snelheid worden berekend. */
export const activityMetrics = pgTable("activity_metrics", {
  activityId: uuid("activity_id").primaryKey().references(() => activities.id, { onDelete: "cascade" }),
  avgHr: smallint("avg_hr"),
  maxHr: smallint("max_hr"),
  calories: integer("calories"),
  elevationM: integer("elevation_m"),
  splits: jsonb("splits").$type<Split[]>(),
  /** Schatting van het horloge, alleen bij hardlopen en wandelen. */
  vo2max: num("vo2max", 4, 1),
  hrZones: jsonb("hr_zones").$type<HrZones>(),
  /** De gps was onbetrouwbaar. Afstand en tempo tellen dan niet mee in tips, records en doelen. */
  gpsOff: boolean("gps_off"),
  /** Vereenvoudigde route als [lat, lon]-paren. */
  route: jsonb("route").$type<[number, number][]>(),
  /** Onbewerkte gegevens van de bron. */
  raw: jsonb("raw"),
}, (t) => [
  check("activity_metrics_hr_ck", sql`(${t.avgHr} is null or ${t.avgHr} between 25 and 250) and (${t.maxHr} is null or ${t.maxHr} between 25 and 250)`),
]).enableRLS();

/** Terugkerende doelen per week, maand of dag. */
export const activityGoals = pgTable("activity_goals", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  /** null = alle sporten. */
  category: text("category"),
  metric: text("metric").notNull(),
  period: text("period").notNull(),
  target: num("target", 8, 1).notNull(),
  archivedAt: ts("archived_at"),
  createdAt: createdAt(),
}, (t) => [
  index("activity_goals_profile_idx").on(t.profileId),
  check("activity_goals_metric_ck", sql`${t.metric} in ('count','distance_km','hours')`),
  check("activity_goals_period_ck", sql`${t.period} in ('week','month','year')`),
  check("activity_goals_target_ck", sql`${t.target} > 0`),
]).enableRLS();

/** Dagelijkse stappen. Bewust los van activiteiten, zodat ze nooit dubbel tellen. */
export const dailyMovement = pgTable("daily_movement", {
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  steps: integer("steps").notNull(),
}, (t) => [primaryKey({ columns: [t.profileId, t.localDate] })]).enableRLS();

/* ---------------------------------------------------------- Krachttraining */

export const muscleGroups = pgTable("muscle_groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: smallint("sort_order").notNull(),
}).enableRLS();

export const exercises = pgTable("exercises", {
  id: id(),
  profileId: uuid("profile_id").references(() => userProfiles.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  equipment: text("equipment").notNull(),
  isCompound: boolean("is_compound").notNull().default(false),
  /** weight = extern gewicht, bodyweight = lichaamsgewicht (+ extra gewicht). */
  loadType: text("load_type").notNull().default("weight"),
  incrementKg: num("increment_kg", 4, 2).notNull().default(2.5),
  instructions: text("instructions").array().notNull().default(sql`'{}'::text[]`),
  /** Slugs van vergelijkbare oefeningen. */
  alternatives: text("alternatives").array().notNull().default(sql`'{}'::text[]`),
  archivedAt: ts("archived_at"),
}, (t) => [
  unique("exercises_slug_uq").on(t.profileId, t.slug).nullsNotDistinct(),
  index("exercises_profile_idx").on(t.profileId),
  check("exercises_load_ck", sql`${t.loadType} in ('weight','bodyweight')`),
]).enableRLS();

export const exerciseMuscleGroups = pgTable("exercise_muscle_groups", {
  exerciseId: uuid("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
  muscleId: text("muscle_id").notNull().references(() => muscleGroups.id),
  role: text("role").notNull(),
}, (t) => [
  primaryKey({ columns: [t.exerciseId, t.muscleId] }),
  index("exercise_muscle_groups_muscle_idx").on(t.muscleId),
  check("exercise_muscle_groups_role_ck", sql`${t.role} in ('primary','secondary')`),
]).enableRLS();

export const workoutPlans = pgTable("workout_plans", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** ISO-weekdagen (1 = maandag) waarop dit schema gepland staat. */
  weekdays: smallint("weekdays").array().notNull().default(sql`'{}'::smallint[]`),
  archivedAt: ts("archived_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("workout_plans_profile_idx").on(t.profileId)]).enableRLS();

export const workoutPlanExercises = pgTable("workout_plan_exercises", {
  id: id(),
  planId: uuid("plan_id").notNull().references(() => workoutPlans.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id").notNull().references(() => exercises.id),
  position: smallint("position").notNull(),
  sets: smallint("sets").notNull().default(3),
  repMin: smallint("rep_min").notNull().default(8),
  repMax: smallint("rep_max").notNull().default(12),
  targetRir: smallint("target_rir"),
  targetWeightKg: num("target_weight_kg", 6, 2),
  restSeconds: smallint("rest_seconds"),
}, (t) => [
  index("workout_plan_exercises_plan_idx").on(t.planId),
  index("workout_plan_exercises_exercise_idx").on(t.exerciseId),
  check("workout_plan_exercises_reps_ck", sql`${t.repMin} between 1 and 100 and ${t.repMax} between ${t.repMin} and 100`),
  check("workout_plan_exercises_sets_ck", sql`${t.sets} between 1 and 20`),
]).enableRLS();

/**
 * Een uitgevoerde training. Schemagegevens worden hierheen gekopieerd, zodat
 * latere wijzigingen in een schema de geschiedenis niet raken.
 */
export const workouts = pgTable("workouts", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  activityId: uuid("activity_id").references(() => activities.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").references(() => workoutPlans.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  status: text("status").notNull().default("active"),
  startedAt: ts("started_at").notNull(),
  finishedAt: ts("finished_at"),
  pausedAt: ts("paused_at"),
  pausedSeconds: integer("paused_seconds").notNull().default(0),
  notes: text("notes"),
  /** Voorkomt dat een oud tabblad nieuwere invoer overschrijft. */
  revision: integer("revision").notNull().default(0),
  syncClient: text("sync_client"),
}, (t) => [
  uniqueIndex("workouts_activity_uq").on(t.activityId),
  index("workouts_plan_idx").on(t.planId),
  // Hooguit één lopende training per profiel.
  uniqueIndex("workouts_one_active_uq").on(t.profileId).where(sql`${t.status} = 'active'`),
  index("workouts_profile_idx").on(t.profileId, t.startedAt),
  check("workouts_status_ck", sql`${t.status} in ('active','completed')`),
  check("workouts_completed_ck", sql`${t.status} <> 'completed' or (${t.activityId} is not null and ${t.finishedAt} is not null)`),
]).enableRLS();

export const workoutExercises = pgTable("workout_exercises", {
  id: id(),
  workoutId: uuid("workout_id").notNull().references(() => workouts.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id").notNull().references(() => exercises.id),
  /** Oorspronkelijke oefening als deze tijdens de training vervangen is. */
  replacedExerciseId: uuid("replaced_exercise_id").references(() => exercises.id),
  position: smallint("position").notNull(),
  skipped: boolean("skipped").notNull().default(false),
  targetSets: smallint("target_sets"),
  repMin: smallint("rep_min"),
  repMax: smallint("rep_max"),
  targetRir: smallint("target_rir"),
  targetWeightKg: num("target_weight_kg", 6, 2),
  restSeconds: smallint("rest_seconds"),
  notes: text("notes"),
}, (t) => [
  index("workout_exercises_workout_idx").on(t.workoutId),
  index("workout_exercises_exercise_idx").on(t.exerciseId),
  index("workout_exercises_replaced_idx").on(t.replacedExerciseId),
]).enableRLS();

export const workoutSets = pgTable("workout_sets", {
  id: id(),
  workoutExerciseId: uuid("workout_exercise_id").notNull().references(() => workoutExercises.id, { onDelete: "cascade" }),
  setNumber: smallint("set_number").notNull(),
  weightKg: num("weight_kg", 6, 2).notNull().default(0),
  reps: smallint("reps").notNull(),
  rir: smallint("rir"),
  isWarmup: boolean("is_warmup").notNull().default(false),
  completed: boolean("completed").notNull().default(false),
  notes: text("notes"),
}, (t) => [
  uniqueIndex("workout_sets_number_uq").on(t.workoutExerciseId, t.setNumber),
  check("workout_sets_values_ck", sql`${t.weightKg} between 0 and 1000 and ${t.reps} between 0 and 500 and (${t.rir} is null or ${t.rir} between 0 and 10)`),
]).enableRLS();

/** Afgeleid: wordt na elke wijziging opnieuw opgebouwd uit sets en activiteiten. */
export const personalRecords = pgTable("personal_records", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id").references(() => exercises.id, { onDelete: "cascade" }),
  activityId: uuid("activity_id").notNull().references(() => activities.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  value: num("value", 10, 2).notNull(),
  previousValue: num("previous_value", 10, 2),
  achievedOn: day("achieved_on").notNull(),
  detail: text("detail"),
}, (t) => [
  index("personal_records_profile_idx").on(t.profileId, t.achievedOn),
  index("personal_records_exercise_idx").on(t.exerciseId),
  index("personal_records_activity_idx").on(t.activityId),
]).enableRLS();

/* ----------------------------------------------------------------- Voeding */

export const foods = pgTable("foods", {
  id: id(),
  profileId: uuid("profile_id").references(() => userProfiles.id, { onDelete: "cascade" }),
  slug: text("slug"),
  name: text("name").notNull(),
  /** Per 100 gram. */
  protein: num("protein", 5, 1).notNull(),
  kcal: num("kcal", 6, 1),
  carbs: num("carbs", 5, 1),
  fat: num("fat", 5, 1),
  servingG: num("serving_g", 6, 1),
  servingLabel: text("serving_label"),
  archivedAt: ts("archived_at"),
}, (t) => [
  uniqueIndex("foods_slug_uq").on(t.slug),
  index("foods_profile_idx").on(t.profileId),
  check("foods_protein_ck", sql`${t.protein} between 0 and 100`),
]).enableRLS();

export const foodFavorites = pgTable("food_favorites", {
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  foodId: uuid("food_id").notNull().references(() => foods.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.profileId, t.foodId] }), index("food_favorites_food_idx").on(t.foodId)]).enableRLS();

/** Opgeslagen maaltijden die in één tik toegevoegd kunnen worden. */
export const meals = pgTable("meals", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: createdAt(),
}, (t) => [index("meals_profile_idx").on(t.profileId)]).enableRLS();

export const mealItems = pgTable("meal_items", {
  id: id(),
  mealId: uuid("meal_id").notNull().references(() => meals.id, { onDelete: "cascade" }),
  foodId: uuid("food_id").notNull().references(() => foods.id),
  grams: num("grams", 6, 1).notNull(),
}, (t) => [index("meal_items_meal_idx").on(t.mealId), index("meal_items_food_idx").on(t.foodId)]).enableRLS();

/** Wat er gegeten is. Voedingswaarden zijn een kopie op het moment van invoer. */
export const mealEntries = pgTable("meal_entries", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  foodId: uuid("food_id").references(() => foods.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  grams: num("grams", 6, 1),
  protein: num("protein", 6, 1).notNull(),
  kcal: num("kcal", 7, 1),
  carbs: num("carbs", 6, 1),
  fat: num("fat", 6, 1),
  origin: text("origin").notNull().default("manual"),
  createdAt: createdAt(),
}, (t) => [
  index("meal_entries_profile_date_idx").on(t.profileId, t.localDate),
  index("meal_entries_food_idx").on(t.foodId),
  check("meal_entries_values_ck", sql`${t.protein} between 0 and 1000`),
]).enableRLS();

/** Het doel dat op die dag gold; totalen worden uit meal_entries berekend. */
export const dailyNutrition = pgTable("daily_nutrition", {
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  /** De bovenkant van de range op die dag. De onderkant volgt daaruit, zie proteinFloor. */
  proteinGoalG: smallint("protein_goal_g").notNull(),
  calorieGoal: smallint("calorie_goal"),
}, (t) => [primaryKey({ columns: [t.profileId, t.localDate] })]).enableRLS();

/* ---------------------------------------------------------------- Lichaam */

export const bodyWeights = pgTable("body_weights", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  weightKg: num("weight_kg", 5, 2).notNull(),
  /** Van een weegschaal die dat meet. Een schatting die per dag schommelt: alleen over weken te vergelijken. */
  fatPct: num("fat_pct", 4, 1),
  /** Alles behalve vet. Spiermassa is dit min de botmassa. */
  leanKg: num("lean_kg", 5, 2),
  boneKg: num("bone_kg", 4, 2),
  waterKg: num("water_kg", 5, 2),
  bmrKcal: smallint("bmr_kcal"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("body_weights_day_uq").on(t.profileId, t.localDate),
  check("body_weights_ck", sql`${t.weightKg} between 25 and 350`),
  check("body_weights_fat_ck", sql`${t.fatPct} between 2 and 75`),
]).enableRLS();

export const bodyMeasurements = pgTable("body_measurements", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  /** waist, chest, arm, thigh of een eigen naam. */
  kind: text("kind").notNull(),
  valueCm: num("value_cm", 5, 1).notNull(),
}, (t) => [
  uniqueIndex("body_measurements_day_uq").on(t.profileId, t.kind, t.localDate),
  check("body_measurements_ck", sql`${t.valueCm} between 5 and 300`),
]).enableRLS();

export const progressPhotos = pgTable("progress_photos", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  pose: text("pose").notNull().default("front"),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  createdAt: createdAt(),
}, (t) => [index("progress_photos_profile_idx").on(t.profileId, t.localDate)]).enableRLS();

/* ---------------------------------------------------------------- Herstel */

export const recoveryLogs = pgTable("recovery_logs", {
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  /** 1 (laag) t/m 5 (hoog). */
  fatigue: smallint("fatigue"),
  soreness: smallint("soreness"),
  recovery: smallint("recovery"),
  restingHr: smallint("resting_hr"),
  hrvMs: smallint("hrv_ms"),
}, (t) => [
  primaryKey({ columns: [t.profileId, t.localDate] }),
  check("recovery_logs_scale_ck", sql`(${t.fatigue} is null or ${t.fatigue} between 1 and 5) and (${t.soreness} is null or ${t.soreness} between 1 and 5) and (${t.recovery} is null or ${t.recovery} between 1 and 5)`),
]).enableRLS();

/** Slaap hoort bij de dag van wakker worden. */
export const sleepRecords = pgTable("sleep_records", {
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  minutes: smallint("minutes").notNull(),
  quality: smallint("quality"),
}, (t) => [
  primaryKey({ columns: [t.profileId, t.localDate] }),
  check("sleep_records_ck", sql`${t.minutes} between 0 and 1440 and (${t.quality} is null or ${t.quality} between 1 and 5)`),
]).enableRLS();

/** Krachtmeting op een EGYM-apparaat: het hoogste gewicht voor één herhaling. Per dag telt de laatste. */
export const strengthTests = pgTable("strength_tests", {
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
  localDate: day("local_date").notNull(),
  kg: num("kg", 6, 2).notNull(),
}, (t) => [
  primaryKey({ columns: [t.profileId, t.exerciseId, t.localDate] }),
  index("strength_tests_exercise_idx").on(t.exerciseId),
  check("strength_tests_ck", sql`${t.kg} > 0`),
]).enableRLS();

/* ------------------------------------------------------------------ Coach */

export type Evidence = { label: string; value: string; /** Lengte van de balk, bij bevindingen van de coach. */ n?: number };

export const coachInsights = pgTable("coach_insights", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  /** Vaste sleutel van de regel, bijv. "stall:bench-press". */
  key: text("key").notNull(),
  origin: text("origin").notNull().default("rules"),
  tone: text("tone").notNull(),
  priority: smallint("priority").notNull(),
  topic: text("topic").notNull(),
  title: text("title").notNull(),
  observation: text("observation").notNull(),
  evidence: jsonb("evidence").$type<Evidence[]>().notNull(),
  cause: text("cause").notNull(),
  confidence: text("confidence").notNull(),
  confidenceReason: text("confidence_reason").notNull(),
  nextStep: text("next_step").notNull(),
  metric: text("metric"),
  generatedOn: day("generated_on").notNull(),
  dismissedAt: ts("dismissed_at"),
}, (t) => [
  uniqueIndex("coach_insights_day_uq").on(t.profileId, t.key, t.generatedOn),
  check("coach_insights_origin_ck", sql`${t.origin} in ('rules','ai')`),
  check("coach_insights_tone_ck", sql`${t.tone} in ('attention','positive','neutral')`),
  check("coach_insights_confidence_ck", sql`${t.confidence} in ('low','medium','high')`),
]).enableRLS();

export const coachRecommendations = pgTable("coach_recommendations", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  insightId: uuid("insight_id").references(() => coachInsights.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  action: text("action").notNull(),
  /** Meetbare grootheid, bijv. "protein_avg" of "e1rm:bench-press". */
  metric: text("metric"),
  baseline: num("baseline", 10, 2),
  startedOn: day("started_on").notNull(),
  evaluateOn: day("evaluate_on").notNull(),
  status: text("status").notNull().default("open"),
}, (t) => [
  index("coach_recommendations_profile_idx").on(t.profileId, t.status),
  index("coach_recommendations_insight_idx").on(t.insightId),
  check("coach_recommendations_status_ck", sql`${t.status} in ('open','evaluated','stopped')`),
]).enableRLS();

export const coachEvaluations = pgTable("coach_evaluations", {
  id: id(),
  recommendationId: uuid("recommendation_id").notNull().references(() => coachRecommendations.id, { onDelete: "cascade" }),
  evaluatedOn: day("evaluated_on").notNull(),
  value: num("value", 10, 2),
  outcome: text("outcome").notNull(),
  note: text("note"),
}, (t) => [
  index("coach_evaluations_recommendation_idx").on(t.recommendationId),
  check("coach_evaluations_outcome_ck", sql`${t.outcome} in ('improved','unchanged','worse','unknown')`),
]).enableRLS();

export const coachMessages = pgTable("coach_messages", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  origin: text("origin").notNull().default("ai"),
  createdAt: createdAt(),
}, (t) => [
  index("coach_messages_profile_idx").on(t.profileId, t.createdAt),
  check("coach_messages_role_ck", sql`${t.role} in ('user','assistant')`),
]).enableRLS();

/* --------------------------------------------------------------- Relaties */

export const activityRelations = relations(activities, ({ one }) => ({
  type: one(activityTypes, { fields: [activities.typeId], references: [activityTypes.id] }),
  source: one(activitySources, { fields: [activities.sourceId], references: [activitySources.id] }),
  metrics: one(activityMetrics, { fields: [activities.id], references: [activityMetrics.activityId] }),
  workout: one(workouts, { fields: [activities.id], references: [workouts.activityId] }),
}));
export const metricRelations = relations(activityMetrics, ({ one }) => ({
  activity: one(activities, { fields: [activityMetrics.activityId], references: [activities.id] }),
}));
export const planRelations = relations(workoutPlans, ({ many }) => ({ exercises: many(workoutPlanExercises) }));
export const planExerciseRelations = relations(workoutPlanExercises, ({ one }) => ({
  plan: one(workoutPlans, { fields: [workoutPlanExercises.planId], references: [workoutPlans.id] }),
  exercise: one(exercises, { fields: [workoutPlanExercises.exerciseId], references: [exercises.id] }),
}));
export const workoutRelations = relations(workouts, ({ many }) => ({ exercises: many(workoutExercises) }));
export const workoutExerciseRelations = relations(workoutExercises, ({ one, many }) => ({
  workout: one(workouts, { fields: [workoutExercises.workoutId], references: [workouts.id] }),
  exercise: one(exercises, { fields: [workoutExercises.exerciseId], references: [exercises.id] }),
  sets: many(workoutSets),
}));
export const setRelations = relations(workoutSets, ({ one }) => ({
  workoutExercise: one(workoutExercises, { fields: [workoutSets.workoutExerciseId], references: [workoutExercises.id] }),
}));
export const exerciseRelations = relations(exercises, ({ many }) => ({ muscles: many(exerciseMuscleGroups) }));
export const exerciseMuscleRelations = relations(exerciseMuscleGroups, ({ one }) => ({
  exercise: one(exercises, { fields: [exerciseMuscleGroups.exerciseId], references: [exercises.id] }),
}));
export const mealRelations = relations(meals, ({ many }) => ({ items: many(mealItems) }));
export const mealItemRelations = relations(mealItems, ({ one }) => ({
  meal: one(meals, { fields: [mealItems.mealId], references: [meals.id] }),
  food: one(foods, { fields: [mealItems.foodId], references: [foods.id] }),
}));
export const recommendationRelations = relations(coachRecommendations, ({ many }) => ({ evaluations: many(coachEvaluations) }));
export const evaluationRelations = relations(coachEvaluations, ({ one }) => ({
  recommendation: one(coachRecommendations, { fields: [coachEvaluations.recommendationId], references: [coachRecommendations.id] }),
}));
