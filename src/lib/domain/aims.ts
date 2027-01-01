import { MUSCLE_IDS, MUSCLE_LABEL, type MuscleId } from "./types";

/**
 * Je doelen, zoals ze bij Instellingen, Doelen staan. Elke tip rekent hiermee; een grens of nadruk hoort hier en niet los in een regel.
 * Je hoofddoel, eiwitdoel en grens voor rustig lopen staan al los in `CoachData`.
 */
export type Aims = {
  /** Spieren met de nadruk. Leeg: alles even belangrijk. */ focus: MuscleId[];
  /** Zo vaak per week. */ strength: number; cardio: number;
  /** Minuten cardio per week. */ minutes: number;
  /** Zoveel herhalingen per set raadt Movara hooguit aan. */ maxReps: number;
  vo2max: number | null;
};
/** Zolang je zelf niets kiest. Tien herhalingen is een standaardrondje EGYM: langer bezig zijn houdt anderen op. */
export const AIMS: Aims = { focus: ["shoulders", "biceps", "triceps"], strength: 2, cardio: 1, minutes: 60, maxReps: 10, vo2max: null };

/** Vanaf zoveel sets per week is een spier genoeg getraind om te groeien: ongeveer het minimum waarbij groei aantoonbaar is. */
export const ENOUGH_SETS = 4;
/** Vanaf zoveel sets per week is een spier genoeg getraind om hem bij te houden. */
export const KEEP_SETS = 2;
/** Grotere spieren waar je armen en schouders in meewerken. Die groeien mee, dus ook daar is meer de bedoeling. */
const HELPS: Partial<Record<MuscleId, MuscleId>> = { shoulders: "chest", triceps: "chest", biceps: "back" };
/** De spieren die moeten groeien: je nadruk, en wat daarbij hoort. */
export const growing = (focus: MuscleId[]): MuscleId[] => (focus.length ? [...new Set([...focus, ...focus.flatMap((m) => HELPS[m] ?? [])])] : [...MUSCLE_IDS]);
export const enoughSets = (m: MuscleId, focus: MuscleId[]) => (growing(focus).includes(m) ? ENOUGH_SETS : KEEP_SETS);
/** Sets per training, met twee trainingen per week. Een oefening telt voor zijn eerste spier. */
export const setsPerTraining = (primary: MuscleId[], focus: MuscleId[]): 1 | 2 => (primary.length && enoughSets(primary[0], focus) === ENOUGH_SETS ? 2 : 1);

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`);
/** In woorden: "armen en schouders". Biceps en triceps samen zijn je armen. */
export function muscleNames(muscles: MuscleId[]): string {
  const arms = muscles.includes("biceps") && muscles.includes("triceps");
  return and([...(arms ? ["armen"] : []), ...muscles.filter((m) => !arms || (m !== "biceps" && m !== "triceps")).map((m) => MUSCLE_LABEL[m].toLowerCase())]);
}
/** In woorden, voor onder een cijfer of in een antwoord. */
export const enoughText = (focus: MuscleId[]) => (growing(focus).length === MUSCLE_IDS.length ? `${ENOUGH_SETS} sets voor elke spier` : `${ENOUGH_SETS} sets voor je ${muscleNames(growing(focus))} en ${KEEP_SETS} voor de rest`);

/** Wat er van je doelen in je instellingen staat, in de schrijfwijze van de database. */
export type AimSettings = { focusMuscles: string[] | null; weekStrength: number; weekCardio: number; weekMinutes: number; maxReps: number };
export const toAims = (x: AimSettings, vo2max: number | null): Aims => ({ focus: x.focusMuscles ? MUSCLE_IDS.filter((m) => x.focusMuscles!.includes(m)) : AIMS.focus, strength: x.weekStrength, cardio: x.weekCardio, minutes: x.weekMinutes, maxReps: x.maxReps, vo2max });
