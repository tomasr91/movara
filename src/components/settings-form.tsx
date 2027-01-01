import app from "$app/app.config";
import { useEffect, useRef, useState } from "react";
import { inputNum, parseNum } from "@/lib/format";
import { saveSettings } from "@/server/actions/settings";
import { Field, Input, NumberInput, Switch, useAction } from "./client";
import { Advanced, Card, Section } from "./ui";

type S = { name: string; birthYear: number | null; heightCm: number | null; timezone: string; trackCalories: boolean; calorieGoal: number | null; walkMinMinutes: number; walkMinKm: number; longWalkKm: number; aiEnabled: boolean };
export function SettingsForm({ initial, aiMissing }: { initial: S; aiMissing: string | null }) {
  const [v, set] = useState(initial), [n, setN] = useState({ birthYear: inputNum(initial.birthYear), heightCm: inputNum(initial.heightCm), calorieGoal: inputNum(initial.calorieGoal), walkMinMinutes: inputNum(initial.walkMinMinutes), walkMinKm: inputNum(initial.walkMinKm), longWalkKm: inputNum(initial.longWalkKm) });
  const a = useAction(saveSettings, { success: "Bewaard" });
  const num = (k: keyof typeof n, label: string, unit: string, hint?: string, placeholder?: string) => <Field label={label} hint={hint}>{(id) => <NumberInput id={id} unit={unit} placeholder={placeholder} value={n[k]} onChange={(e) => setN({ ...n, [k]: e.target.value })} onBlur={() => keep()} />}</Field>;
  const values = (x: S): S => ({ ...x, birthYear: parseNum(n.birthYear), heightCm: parseNum(n.heightCm), calorieGoal: parseNum(n.calorieGoal), walkMinMinutes: parseNum(n.walkMinMinutes) ?? initial.walkMinMinutes, walkMinKm: parseNum(n.walkMinKm) ?? initial.walkMinKm, longWalkKm: parseNum(n.longWalkKm) ?? initial.longWalkKm }), last = useRef(JSON.stringify(values(initial)));
  /** Bewaart alleen als er iets veranderd is. Een veld telt zodra je het verlaat, een schakelaar meteen. */
  const keep = (x = v) => { const all = values(x), text = JSON.stringify(all); if (text === last.current) return; last.current = text; a.run(all); }, latest = useRef(keep);
  const flip = (x: Partial<S>) => { const all = { ...v, ...x }; set(all); keep(all); };
  useEffect(() => { latest.current = keep; });
  // Ook als je weggaat terwijl je nog in een veld staat, bijvoorbeeld met de terugknop.
  useEffect(() => () => latest.current(), []);
  return (
    <form onSubmit={(e) => { e.preventDefault(); keep(); }}>
      <Section title="Profiel"><Card className="space-y-4">
        <Field label="Naam">{(id) => <Input id={id} maxLength={60} autoComplete="given-name" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} onBlur={() => keep()} />}</Field>
        <div className="grid grid-cols-2 gap-3">{num("birthYear", "Geboortejaar", "")}{num("heightCm", "Lengte", "cm")}</div>
      </Card></Section>
      {app.food && <Section title="Voeding"><Card className="space-y-4">
        <Switch label="Calorieën en macro's tonen" hint="Staat standaard uit om het rustig te houden" checked={v.trackCalories} onChange={(trackCalories) => flip({ trackCalories })} />
        {v.trackCalories && num("calorieGoal", "Caloriedoel, optioneel", "kcal")}
      </Card></Section>}
      <Advanced><Section title="Training"><Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">{num("walkMinMinutes", "Wandeling telt vanaf", "min")}{num("walkMinKm", "of vanaf", "km", "0 telt alles mee")}</div>
        {num("longWalkKm", "Lange wandeling vanaf", "km", "Een geïmporteerde wandeling vanaf deze afstand wordt als lange wandeling opgeslagen.")}
        <p className="text-sm text-fg-2">Kortere wandelingen worden bewaard als dagelijkse beweging en tellen niet als sportmoment. Bestaande wandelingen worden bij een wijziging opnieuw beoordeeld.</p>
      </Card></Section>
      <Section title="AI"><Card className="space-y-3">
        <Switch label="AI gebruiken" hint={aiMissing ?? "Voor vrije vragen aan de coach"} checked={v.aiEnabled} onChange={(aiEnabled) => flip({ aiEnabled })} />
        <p className="text-sm text-fg-2">Bij een vrije vraag gaat een berekende samenvatting van je training,{app.food && " voeding,"} gewicht, doelen en herstel naar Anthropic. Bij het standaardmodel bewaart Anthropic die tot 30 dagen. Notities, namen van activiteiten en routes gaan niet mee.</p>
      </Card></Section>
      <Section title="Tijdzone"><Card><Field label="Tijdzone">{(id) => <Input id={id} value={v.timezone} onChange={(e) => set({ ...v, timezone: e.target.value })} onBlur={() => keep()} />}</Field></Card></Section></Advanced>
    </form>
  );
}
