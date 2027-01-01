import { Goals } from "@/components/goals";
import { SettingsTabs } from "@/components/tabs";
import { bodyNow } from "@/lib/domain/body";
import { getContext } from "@/server/context";
import { coachData, goals, weightPoints } from "@/server/queries";

export const metadata = { title: "Doelen" };
/** Alle doelen op één plek. Elke tip in de app gaat hiervan uit. */
export default async function GoalSettings() {
  const ctx = await getContext(), { settings: s } = ctx, [d, g, w] = await Promise.all([coachData(ctx), goals(ctx.profileId), weightPoints(ctx.profileId)]), fit = g.outcome.find((x) => x.kind === "vo2max");
  return (
    <div className="mx-auto max-w-2xl"><SettingsTabs />
      <p className="mb-6 text-fg-2">Alle tips gaan uit van deze doelen. Tik op een regel om hem aan te passen.</p>
      <Goals goal={ctx.goal} aims={d.aims} deadline={fit?.deadline ?? null} easyHr={s.easyHr} protein={ctx.protein} weight={ctx.weekWeight} body={{ muscle: bodyNow(w, "muscle"), fat: bodyNow(w, "fat"), weight: bodyNow(w, "weight") }} own={{ mode: s.proteinMode === "manual" ? "manual" : "auto", perKg: s.proteinPerKg, manual: s.proteinManualG }} />
    </div>
  );
}
