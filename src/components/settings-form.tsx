"use client";
import { useState } from "react";
import { GOALS, GOAL_LABEL, type Goal } from "@/lib/domain/types";
import { dec, inputNum, parseNum } from "@/lib/format";
import { saveSettings } from "@/server/actions/settings";
import { Choice, Field, Input, NumberInput, Select, Switch, useAction } from "./client";
import { Button, Card, Section } from "./ui";

type S = { name: string; birthYear: number | null; heightCm: number | null; primaryGoal: Goal; timezone: string; proteinMode: "auto" | "manual"; proteinPerKg: number | null; proteinManualG: number | null; trackCalories: boolean; calorieGoal: number | null; walkMinMinutes: number; walkMinKm: number; longWalkKm: number; defaultRestSeconds: number; aiEnabled: boolean };
export function SettingsForm({ initial, weight, perKgDefault, aiKey }: { initial: S; weight: number | null; perKgDefault: Record<Goal, number>; aiKey: boolean }) {
  const [v, set] = useState(initial), [n, setN] = useState({ birthYear: inputNum(initial.birthYear), heightCm: inputNum(initial.heightCm), proteinPerKg: inputNum(initial.proteinPerKg), proteinManualG: inputNum(initial.proteinManualG), calorieGoal: inputNum(initial.calorieGoal), walkMinMinutes: inputNum(initial.walkMinMinutes), walkMinKm: inputNum(initial.walkMinKm), longWalkKm: inputNum(initial.longWalkKm), defaultRestSeconds: inputNum(initial.defaultRestSeconds) });
  const a = useAction(saveSettings, { success: "Instellingen opgeslagen" }), perKg = parseNum(n.proteinPerKg) ?? perKgDefault[v.primaryGoal];
  const num = (k: keyof typeof n, label: string, unit: string, hint?: string, placeholder?: string) => <Field label={label} hint={hint}>{(id) => <NumberInput id={id} unit={unit} placeholder={placeholder} value={n[k]} onChange={(e) => setN({ ...n, [k]: e.target.value })} />}</Field>;
  const submit = () => a.run({ ...v, birthYear: parseNum(n.birthYear), heightCm: parseNum(n.heightCm), proteinPerKg: parseNum(n.proteinPerKg), proteinManualG: parseNum(n.proteinManualG), calorieGoal: parseNum(n.calorieGoal), walkMinMinutes: parseNum(n.walkMinMinutes) ?? initial.walkMinMinutes, walkMinKm: parseNum(n.walkMinKm) ?? initial.walkMinKm, longWalkKm: parseNum(n.longWalkKm) ?? initial.longWalkKm, defaultRestSeconds: parseNum(n.defaultRestSeconds) ?? initial.defaultRestSeconds });
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Section title="Profiel"><Card className="space-y-4">
        <Field label="Naam">{(id) => <Input id={id} maxLength={60} autoComplete="given-name" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} />}</Field>
        <div className="grid grid-cols-2 gap-3">{num("birthYear", "Geboortejaar", "")}{num("heightCm", "Lengte", "cm")}</div>
        <Field label="Hoofddoel" hint="Stuurt je eiwitdoel en de adviezen van de coach.">{(id) => <Select id={id} value={v.primaryGoal} onChange={(e) => set({ ...v, primaryGoal: e.target.value as Goal })}>{GOALS.map((g) => <option key={g} value={g}>{GOAL_LABEL[g]}</option>)}</Select>}</Field>
        <Field label="Tijdzone">{(id) => <Input id={id} value={v.timezone} onChange={(e) => set({ ...v, timezone: e.target.value })} />}</Field>
      </Card></Section>
      <div id="eiwit" className="mt-8 scroll-mt-6"><Section title="Voeding"><Card className="space-y-4">
        <Choice label="Eiwitdoel" value={v.proteinMode} onChange={(proteinMode) => set({ ...v, proteinMode })} options={[{ value: "auto", label: "Uit gewicht" }, { value: "manual", label: "Zelf kiezen" }]} />
        {v.proteinMode === "auto" ? num("proteinPerKg", "Gram eiwit per kilo", "g/kg", weight ? `Komt neer op ${Math.round((weight * perKg) / 5) * 5} g per dag bij ${dec(weight)} kg. Gangbaar bij training is 1,6 tot 2,2.` : "Leg eerst je gewicht vast. Tot die tijd geldt 120 g.", inputNum(perKgDefault[v.primaryGoal])) : num("proteinManualG", "Eiwitdoel per dag", "g")}
        <Switch label="Calorieën en macro's tonen" hint="Staat standaard uit om het rustig te houden" checked={v.trackCalories} onChange={(trackCalories) => set({ ...v, trackCalories })} />
        {v.trackCalories && num("calorieGoal", "Caloriedoel, optioneel", "kcal")}
      </Card></Section></div>
      <Section title="Training"><Card className="space-y-4">
        {num("defaultRestSeconds", "Rusttijd tussen sets", "sec", "0 zet de timer uit. Per oefening aan te passen in je schema.")}
        <div className="grid grid-cols-2 gap-3">{num("walkMinMinutes", "Wandeling telt vanaf", "min")}{num("walkMinKm", "of vanaf", "km", "0 telt alles mee")}</div>
        {num("longWalkKm", "Lange wandeling vanaf", "km", "Een geïmporteerde wandeling vanaf deze afstand wordt als lange wandeling opgeslagen.")}
        <p className="text-sm text-fg-2">Kortere wandelingen worden bewaard als dagelijkse beweging en tellen niet als sportmoment. Bestaande wandelingen worden bij een wijziging opnieuw beoordeeld.</p>
      </Card></Section>
      <Section title="AI"><Card className="space-y-3">
        <Switch label="AI gebruiken" hint={aiKey ? "Voor vrije vragen aan de coach en fotoherkenning" : "Nog geen ANTHROPIC_API_KEY ingesteld op de server"} checked={v.aiEnabled} onChange={(aiEnabled) => set({ ...v, aiEnabled })} />
        <p className="text-sm text-fg-2">Bij een vrije vraag gaat een berekende samenvatting van je training, voeding, gewicht en herstel naar Anthropic. Bij het standaardmodel bewaart Anthropic die tot 30 dagen. Notities, namen van activiteiten, routes en voortgangsfoto&apos;s gaan niet mee.</p>
      </Card></Section>
      <Button type="submit" variant="primary" size="lg" className="mt-6 w-full" disabled={a.pending}>{a.pending ? "Opslaan" : "Instellingen opslaan"}</Button>
    </form>
  );
}
