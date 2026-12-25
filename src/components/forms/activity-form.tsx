"use client";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/domain/types";
import { parseDuration, parseNum } from "@/lib/format";
import { addActivityType, saveActivity } from "@/server/actions/activities";
import { Field, Input, NumberInput, Select, Sheet, Switch, Textarea, useAction } from "../client";
import { Button, Card } from "../ui";

export type TypeOption = { id: string; name: string; category: string; hasDistance: boolean; hasElevation: boolean; isDailyMovement: boolean };
export type ActivityDraft = { id?: string; typeId: string; date: string; time: string; duration: string; distance: string; title: string; notes: string; avgHr: string; maxHr: string; calories: string; elevation: string };

export function ActivityForm({ types, initial, today }: { types: TypeOption[]; initial: ActivityDraft; today: string }) {
  const [v, set] = useState(initial), router = useRouter(), [error, setError] = useState<string | null>(null), t = types.find((x) => x.id === v.typeId);
  const save = useAction(saveActivity, { success: (d) => (d.counts ? "Activiteit opgeslagen" : "Opgeslagen als dagelijkse beweging"), done: (d) => { router.push(`/activiteiten/${d.id}`); } });
  const on = (k: keyof ActivityDraft) => (e: { target: { value: string } }) => { setError(null); set({ ...v, [k]: e.target.value }); };
  const submit = () => {
    const durationS = parseDuration(v.duration);
    if (durationS === null) return setError("Vul de duur in als minuten (45) of uren:minuten:seconden (1:05:30).");
    const bad = (["distance", "avgHr", "maxHr", "calories", "elevation"] as const).find((k) => v[k].trim() && parseNum(v[k]) === null);
    if (bad) return setError("Gebruik alleen cijfers in de getalvelden.");
    save.run({ id: v.id, typeId: v.typeId, date: v.date, time: v.time, durationS, distanceKm: t?.hasDistance ? parseNum(v.distance) : null, title: v.title, notes: v.notes, avgHr: parseNum(v.avgHr), maxHr: parseNum(v.maxHr), calories: parseNum(v.calories), elevationM: t?.hasElevation ? parseNum(v.elevation) : null });
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Card className="space-y-4">
        <div className="flex items-end gap-2">
          <Field label="Sport" className="flex-1">{(id) => <Select id={id} value={v.typeId} onChange={on("typeId")}>{CATEGORIES.map((c) => { const xs = types.filter((x) => x.category === c); return xs.length ? <optgroup key={c} label={CATEGORY_LABEL[c]}>{xs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup> : null; })}</Select>}</Field>
          <NewType onAdded={(id) => set({ ...v, typeId: id })} />
        </div>
        {t?.category === "strength" && !v.id && <p className="rounded-[10px] bg-raised px-3 py-2 text-sm text-fg-2">Wil je sets en gewichten bijhouden? Start dan een training. Hier leg je alleen de duur vast.</p>}
        {t?.isDailyMovement && <p className="rounded-[10px] bg-raised px-3 py-2 text-sm text-fg-2">Dagelijkse beweging wordt bewaard, maar telt niet als sportmoment.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Datum">{(id) => <Input id={id} type="date" max={today} value={v.date} onChange={on("date")} required />}</Field>
          <Field label="Starttijd">{(id) => <Input id={id} type="time" value={v.time} onChange={on("time")} required />}</Field>
          <Field label="Duur" hint="Minuten of u:mm:ss">{(id) => <Input id={id} inputMode="text" placeholder="45 of 1:05:30" value={v.duration} onChange={on("duration")} required aria-invalid={!!error} />}</Field>
          {t?.hasDistance && <Field label="Afstand">{(id) => <NumberInput id={id} unit="km" value={v.distance} onChange={on("distance")} />}</Field>}
        </div>
      </Card>
      <details className="group rounded-2xl border bg-card" open={!!(initial.title || initial.notes || initial.avgHr || initial.calories || initial.elevation)}>
        <summary className="flex min-h-12 items-center px-4 font-medium">Meer gegevens, optioneel</summary>
        <div className="space-y-4 px-4 pb-4">
          <Field label="Naam">{(id) => <Input id={id} maxLength={120} placeholder={t?.name} value={v.title} onChange={on("title")} />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Gemiddelde hartslag">{(id) => <NumberInput id={id} unit="bpm" value={v.avgHr} onChange={on("avgHr")} />}</Field>
            <Field label="Maximale hartslag">{(id) => <NumberInput id={id} unit="bpm" value={v.maxHr} onChange={on("maxHr")} />}</Field>
            <Field label="Calorieën">{(id) => <NumberInput id={id} unit="kcal" value={v.calories} onChange={on("calories")} />}</Field>
            {t?.hasElevation && <Field label="Hoogtemeters">{(id) => <NumberInput id={id} unit="m" value={v.elevation} onChange={on("elevation")} />}</Field>}
          </div>
          <Field label="Notitie">{(id) => <Textarea id={id} maxLength={2000} value={v.notes} onChange={on("notes")} />}</Field>
        </div>
      </details>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={save.pending}>{save.pending ? "Opslaan" : v.id ? "Wijzigingen opslaan" : "Activiteit opslaan"}</Button>
    </form>
  );
}

function NewType({ onAdded }: { onAdded: (id: string) => void }) {
  const [open, setOpen] = useState(false), [name, setName] = useState(""), [category, setCategory] = useState<Category>("other"), [hasDistance, setDist] = useState(false), router = useRouter();
  const a = useAction(addActivityType, { success: "Sport toegevoegd", done: (d) => { onAdded(d.id); setOpen(false); setName(""); router.refresh(); } });
  return (
    <Sheet open={open} onOpenChange={setOpen} title="Eigen sport toevoegen" trigger={<Button size="icon" aria-label="Eigen sport toevoegen"><Plus /></Button>}>
      <div className="space-y-4">
        <Field label="Naam">{(id) => <Input id={id} maxLength={40} placeholder="Bijv. padel of klimmen" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Telt mee bij">{(id) => <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select>}</Field>
        <Switch label="Heeft een afstand" checked={hasDistance} onChange={setDist} />
        <Button variant="primary" className="w-full" disabled={a.pending || name.trim().length < 2} onClick={() => a.run({ name, category, hasDistance })}>Toevoegen</Button>
      </div>
    </Sheet>
  );
}
