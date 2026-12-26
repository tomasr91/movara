import { muscleAttention, WEEK_DAYS } from "./muscle-attention";
import type { TopTip } from "./top-tip";
import { MUSCLE_IDS, MUSCLE_LABEL, type ActivityRow, type LiftSession, type MuscleId } from "./types";

const PUSH: MuscleId[] = ["chest", "shoulders", "triceps"], PULL: MuscleId[] = ["back", "biceps"], UPPER = [...PUSH, ...PULL], LEGS: MuscleId[] = ["quads", "hamstrings", "glutes", "calves"];
const list = (ids: MuscleId[]) => { const n = ids.map((m) => MUSCLE_LABEL[m].toLowerCase()); return n.length > 1 ? `${n.slice(0, -1).join(", ")} en ${n.at(-1)}` : n[0]; };

/** Welke training vult aan wat de laatste 7 dagen weinig aandacht kreeg? Null als de gegevens daar geen antwoord op geven. */
export function weekTip(activities: ActivityRow[], lifts: LiftSession[], today: string): TopTip | null {
  if (!activities.length) return null;
  const { cardio, strength, both } = muscleAttention(activities, lifts, today, WEEK_DAYS);
  // Van een krachttraining zonder sets is niet bekend welke spieren meededen. Dan is "weinig aandacht" niet te zeggen.
  if (strength.skipped) return null;
  const gaps = MUSCLE_IDS.filter((id) => both.muscles.find((m) => m.id === id)!.value < 1), of = (ids: MuscleId[]) => ids.filter((m) => gaps.includes(m));
  const upper = of(UPPER), legs = of(LEGS), note = cardio.skipped ? ` ${cardio.skipped === 1 ? "Eén activiteit is" : `${cardio.skipped} activiteiten zijn`} niet aan spieren toe te wijzen.` : "";
  const tip = (title: string, ids: MuscleId[], step: string): TopTip => ({ tone: "attention", title, why: `Weinig aandacht in de afgelopen 7 dagen: ${list(ids)}.${note}`, step, href: "/analyse" });
  if (!gaps.length) return { tone: "positive", title: "Alles is aan bod gekomen", why: "Elke spiergroep kreeg de afgelopen 7 dagen aandacht.", step: "Houd dit ritme vast.", href: "/analyse" };
  if (upper.length >= 3 && legs.length >= 3) return { ...tip("Train je hele lichaam", gaps, "Doe een krachttraining met een duwoefening, een trekoefening en een beenoefening."), ...(gaps.length === MUSCLE_IDS.length && { why: `De afgelopen 7 dagen kreeg geen enkele spiergroep veel aandacht.${note}` }) };
  if (upper.length && upper.length >= legs.length) {
    if (!of(PULL).length) return tip("Doe er een duwoefening bij", upper, "Neem in je volgende training bijvoorbeeld de chest press of shoulder press mee.");
    if (!of(PUSH).length) return tip("Doe er een trekoefening bij", upper, "Neem in je volgende training bijvoorbeeld roeien of de lat pulldown mee.");
    return tip("Train je bovenlichaam", upper, "Doe een krachttraining met een duwoefening en een trekoefening. Zwemmen kan ook.");
  }
  if (legs.length) return tip("Geef je benen aandacht", legs, "Ga een half uur hardlopen of fietsen, of neem een beenoefening als de leg press mee.");
  const core = of(["abs", "lower_back"]);
  if (core.length === 2) return tip("Train je romp", core, "Sluit je volgende training af met een paar sets voor je buik en de back extension.");
  return core[0] === "abs" ? tip("Doe er buikoefeningen bij", core, "Sluit je volgende training af met een paar sets voor je buik.") : tip("Geef je onderrug aandacht", core, "Neem in je volgende training de back extension mee.");
}
