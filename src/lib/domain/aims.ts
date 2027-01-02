import { MUSCLE_IDS, MUSCLE_LABEL, type MuscleId } from "./types";

/** Gewicht en spier in kg, vet als percentage. Leeg: geen doel. Een gewicht kiezen kan alleen in een app met `weightAim`: wie op spier en vet stuurt, heeft er geen nodig. */
export type BodyAim = { weight: number | null; muscle: number | null; fat: number | null };
export type BodyAimId = keyof BodyAim;
/** Zo heten ze in `user_goals`. */
export const BODY_KIND = { weight: "body_weight", muscle: "muscle_mass", fat: "body_fat" } as const satisfies Record<BodyAimId, string>;
export const BODY_AIMS = Object.keys(BODY_KIND) as BodyAimId[];
/** Uit de lopende doelen van `user_goals`. */
export function toBodyAim(goals: { kind: unknown; target: unknown }[]): BodyAim {
  const of = (id: BodyAimId) => { const t = goals.find((g) => g.kind === BODY_KIND[id])?.target; return typeof t === "number" ? t : null; };
  return { weight: of("weight"), muscle: of("muscle"), fat: of("fat") };
}

/** Een afstand die je in een bepaald tempo wilt lopen, in seconden per kilometer. In `user_goals` is dat `run_pace` met de afstand in meters. */
export type Race = { km: number; pace: number };
export const RACE_KIND = "run_pace";
/** Uit de lopende doelen van `user_goals`. De repo schrijft de afstand als `distance_m`. */
export function toRace(goals: { kind: unknown; target: unknown; distanceM?: unknown; distance_m?: unknown }[]): Race | null {
  const g = goals.find((x) => x.kind === RACE_KIND), m = g?.distanceM ?? g?.distance_m;
  return typeof g?.target === "number" && typeof m === "number" && m > 0 ? { km: m / 1000, pace: g.target } : null;
}

/**
 * Je doelen, zoals ze bij Instellingen, Doelen staan. Elke tip rekent hiermee; een grens of nadruk hoort hier en niet los in een regel.
 * Je hoofddoel, eiwitdoel en grens voor rustig lopen staan al los in `CoachData`.
 */
export type Aims = {
  /** Spieren met de nadruk. Leeg: alles even belangrijk. */ focus: MuscleId[];
  /** Zo vaak per week. */ strength: number; cardio: number;
  /** Minuten cardio per week. */ minutes: number;
  /** Zoveel herhalingen per set raadt Movara hooguit aan. */ maxReps: number;
  /** Waar je lichaam heen mag. */ body: BodyAim;
  /** Een afstand in een tempo. Dan stuurt dit wat je loopt. */ race: Race | null;
};
/** Zolang je zelf niets kiest. Tien herhalingen is een standaardrondje EGYM: langer bezig zijn houdt anderen op. */
export const AIMS: Aims = { focus: ["shoulders", "biceps", "triceps"], strength: 2, cardio: 1, minutes: 60, maxReps: 10, body: { weight: null, muscle: null, fat: null }, race: null };

/** Zoveel herhalingen doe je als er gewicht bij komt: 6 tot 8, en wie langere sets doet blijft dichter bij wat die gewend is. */
export const fewer = (maxReps: number) => { const to = Math.max(Math.min(8, maxReps), Math.round(maxReps * 0.8)); return { to, text: `${Math.max(1, to - 2)} tot ${to}` }; };

/** Vanaf zoveel sets per week is een spier genoeg getraind om te groeien: ongeveer het minimum waarbij groei aantoonbaar is. */
const ENOUGH_SETS = 4;
/** Vanaf zoveel sets per week is een spier genoeg getraind om hem bij te houden. */
const KEEP_SETS = 2;
/** Grotere spieren waar je armen en schouders in meewerken. Die groeien mee, dus ook daar is meer de bedoeling. */
const HELPS: Partial<Record<MuscleId, MuscleId>> = { shoulders: "chest", triceps: "chest", biceps: "back" };
/** Deze werken op de apparaten vooral mee. Zonder nadruk is dat genoeg, anders zouden ze met een vol rondje nooit genoeg krijgen. */
export const HELPED = Object.keys(HELPS) as MuscleId[];
/** De spieren die moeten groeien: je nadruk, en wat daarbij hoort. Zonder nadruk alle grote spieren. */
export const growing = (focus: MuscleId[]): MuscleId[] => (focus.length ? [...new Set([...focus, ...focus.flatMap((m) => HELPS[m] ?? [])])] : MUSCLE_IDS.filter((m) => !HELPED.includes(m)));
/**
 * Sets per week waarbij een spier genoeg kreeg. Zonder nadruk hoort dat bij hoe vaak je naar de gym wilt: ga je één keer per week,
 * dan is één vol rondje van twee genoeg. Anders haal je je weekdoel en blijft het spierfiguur toch oranje.
 */
export const enoughSets = (m: MuscleId, { focus, strength }: Pick<Aims, "focus" | "strength">) => (growing(focus).includes(m) ? ENOUGH_SETS : KEEP_SETS) / (!focus.length && strength <= 1 ? 2 : 1);
/** Sets per training, met twee trainingen per week. Een oefening telt voor zijn eerste spier. */
export const setsPerTraining = (primary: MuscleId[], focus: MuscleId[]): 1 | 2 => (primary.length && growing(focus).includes(primary[0]) ? 2 : 1);

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`);
/** In woorden: "armen en schouders". Biceps en triceps samen zijn je armen. */
export function muscleNames(muscles: MuscleId[]): string {
  const arms = muscles.includes("biceps") && muscles.includes("triceps");
  return and([...(arms ? ["armen"] : []), ...muscles.filter((m) => !arms || (m !== "biceps" && m !== "triceps")).map((m) => MUSCLE_LABEL[m].toLowerCase())]);
}
/** In woorden, voor onder een cijfer of in een antwoord. */
export const enoughText = ({ focus, strength }: Pick<Aims, "focus" | "strength">) => (!focus.length ? `${enoughSets("chest", { focus, strength })} sets voor elke grote spier en ${enoughSets("biceps", { focus, strength })} voor je ${muscleNames(HELPED)}` : `${ENOUGH_SETS} sets voor je ${muscleNames(growing(focus))} en ${KEEP_SETS} voor de rest`);

/** Wat er van je doelen in je instellingen staat, in de schrijfwijze van de database. */
type AimSettings = { focusMuscles: string[] | null; weekStrength: number; weekCardio: number; weekMinutes: number; maxReps: number };
export const toAims = (x: AimSettings, body: BodyAim = AIMS.body, race: Race | null = null): Aims => ({ focus: x.focusMuscles ? MUSCLE_IDS.filter((m) => x.focusMuscles!.includes(m)) : AIMS.focus, strength: x.weekStrength, cardio: x.weekCardio, minutes: x.weekMinutes, maxReps: x.maxReps, body, race });
