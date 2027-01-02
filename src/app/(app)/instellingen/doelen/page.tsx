import { Goals } from "@/components/goals";
import { SettingsTabs } from "@/components/tabs";
import { bodyNow } from "@/lib/domain/body";
import { getContext } from "@/server/context";
import { coachData, weightPoints } from "@/server/queries";

export const metadata = { title: "Doelen" };
/** Alle doelen op één plek. Elke tip in de app gaat hiervan uit. */
export default async function GoalSettings() {
  const ctx = await getContext(), { settings: s } = ctx, [d, w] = await Promise.all([coachData(ctx), weightPoints(ctx.profileId)]);
  return (
    <div className="mx-auto max-w-2xl"><SettingsTabs />
      <p className="mb-6 text-fg-2">Alle tips gaan uit van deze doelen. Tik op een regel om hem aan te passen.</p>
      <Goals goal={ctx.goal} aims={d.aims} easyHr={s.easyHr} protein={ctx.protein} weight={ctx.weekWeight} body={{ weight: bodyNow(w, "weight"), muscle: bodyNow(w, "muscle"), fat: bodyNow(w, "fat") }} own={{ mode: s.proteinMode === "manual" ? "manual" : "auto", perKg: s.proteinPerKg, manual: s.proteinManualG }} />
    </div>
  );
}
