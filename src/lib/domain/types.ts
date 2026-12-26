export const CATEGORIES = ["strength", "run", "walk", "ride", "swim", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  strength: "Kracht", run: "Hardlopen", walk: "Wandelen", ride: "Fietsen", swim: "Zwemmen", other: "Overig",
};

export const MUSCLE_IDS = [
  "chest", "back", "lower_back", "shoulders", "biceps", "triceps", "abs", "quads", "hamstrings", "glutes", "calves",
] as const;
export type MuscleId = (typeof MUSCLE_IDS)[number];

export const MUSCLE_LABEL: Record<MuscleId, string> = {
  chest: "Borst", back: "Bovenrug", lower_back: "Onderrug", shoulders: "Schouders", biceps: "Biceps", triceps: "Triceps", abs: "Buik",
  quads: "Quadriceps", hamstrings: "Hamstrings", glutes: "Billen", calves: "Kuiten",
};

export const GOALS = ["muscle", "strength", "fat_loss", "maintain", "endurance"] as const;
export type Goal = (typeof GOALS)[number];
export const GOAL_LABEL: Record<Goal, string> = {
  muscle: "Spieropbouw", strength: "Sterker worden", fat_loss: "Vet verliezen", maintain: "Op peil blijven", endurance: "Conditie verbeteren",
};

export type PaceUnit = "min_km" | "km_h" | "min_100m";

/** Activiteit zoals de rekenlogica hem nodig heeft. */
export type ActivityRow = {
  id: string; date: string; startedAt: string; category: Category;
  typeId: string; typeName: string; icon: string; paceUnit: PaceUnit | null;
  title: string | null; durationS: number; distanceM: number | null;
  avgHr: number | null; elevationM: number | null; source: string;
  /** Alleen bij krachttraining met sets. */
  volumeKg: number | null; setCount: number | null;
};

export type SetRow = { weightKg: number; reps: number; rir: number | null; isWarmup: boolean };

/** Alle werksets van één oefening in één training. */
export type LiftSession = {
  workoutId: string; activityId: string; date: string;
  exerciseId: string; exerciseSlug: string; exerciseName: string;
  bodyweight: boolean; compound: boolean; incrementKg: number;
  primary: MuscleId[]; secondary: MuscleId[];
  repMin: number | null; repMax: number | null; targetRir: number | null;
  sets: SetRow[];
};
