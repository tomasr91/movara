import { SettingsForm } from "@/components/settings-form";
import { SettingsTabs } from "@/components/tabs";
import { ThemeChoice } from "@/components/theme-choice";
import { Card, Section } from "@/components/ui";
import { anthropicKey, KEY_MISSING } from "@/server/keys";
import { getContext } from "@/server/context";

export const metadata = { title: "Instellingen" };
export default async function Settings() {
  const ctx = await getContext(), { profile: p, settings: s } = ctx;
  return (
    <div className="mx-auto max-w-2xl"><SettingsTabs />
      <SettingsForm aiMissing={anthropicKey() ? null : KEY_MISSING} initial={{ name: p.name, birthYear: p.birthYear, heightCm: p.heightCm, timezone: s.timezone, trackCalories: s.trackCalories, calorieGoal: s.calorieGoal, walkMinMinutes: s.walkMinMinutes, walkMinKm: s.walkMinKm, longWalkKm: s.longWalkKm, aiEnabled: s.aiEnabled }} />
      <Section title="Weergave"><Card><ThemeChoice /></Card></Section>
    </div>
  );
}
