import { SettingsForm } from "@/components/settings-form";
import { SettingsTabs } from "@/components/tabs";
import { ThemeChoice } from "@/components/theme-choice";
import { Button, Card, PageHeader, Section } from "@/components/ui";
import { authConfig } from "@/lib/auth";
import { PROTEIN_PER_KG } from "@/lib/domain/body";
import { logout } from "@/server/actions/settings";
import { anthropicKey, KEY_MISSING } from "@/server/keys";
import { getContext } from "@/server/context";

export const metadata = { title: "Instellingen" };
export default async function Settings() {
  const ctx = await getContext(), { profile: p, settings: s } = ctx;
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Instellingen" /><SettingsTabs />
      <SettingsForm weight={ctx.weight?.kg ?? null} perKgDefault={PROTEIN_PER_KG} aiMissing={anthropicKey() ? null : KEY_MISSING} initial={{ name: p.name, birthYear: p.birthYear, heightCm: p.heightCm, primaryGoal: ctx.goal, timezone: s.timezone, proteinMode: s.proteinMode === "manual" ? "manual" : "auto", proteinPerKg: s.proteinPerKg, proteinManualG: s.proteinManualG, trackCalories: s.trackCalories, calorieGoal: s.calorieGoal, walkMinMinutes: s.walkMinMinutes, walkMinKm: s.walkMinKm, longWalkKm: s.longWalkKm, defaultRestSeconds: s.defaultRestSeconds, aiEnabled: s.aiEnabled }} />
      <Section title="Weergave"><Card><ThemeChoice /></Card></Section>
      {authConfig().mode === "password" && <form action={logout} className="mt-8"><Button type="submit" className="w-full">Uitloggen</Button></form>}
    </div>
  );
}
