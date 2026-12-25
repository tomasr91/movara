"use client";
import { useState } from "react";
import { inputNum, parseNum } from "@/lib/format";
import { saveFood } from "@/server/actions/nutrition";
import type { Food } from "@/server/nutrition";
import { Field, Input, NumberInput, useAction } from "../client";
import { Button } from "../ui";

export function FoodForm({ food, name = "", done, cancel }: { food?: Food; name?: string; done: (id: string) => void; cancel: () => void }) {
  const [v, set] = useState({ name: food?.name ?? name, protein: inputNum(food?.protein), kcal: inputNum(food?.kcal), carbs: inputNum(food?.carbs), fat: inputNum(food?.fat), serving: inputNum(food?.servingG) }), a = useAction(saveFood, { success: "Product opgeslagen", done: (d) => done(d.id) });
  const f = (k: keyof typeof v, label: string, unit: string) => <Field label={label}>{(id) => <NumberInput id={id} unit={unit} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} />}</Field>;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ id: food?.id, name: v.name, protein: parseNum(v.protein)!, kcal: parseNum(v.kcal), carbs: parseNum(v.carbs), fat: parseNum(v.fat), servingG: parseNum(v.serving) }); }}>
      <Field label="Naam">{(id) => <Input id={id} maxLength={80} value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} />}</Field>
      <p className="text-sm text-fg-2">Neem de waarden per 100 gram over van het etiket. Alleen eiwit is nodig.</p>
      <div className="grid grid-cols-2 gap-3">{f("protein", "Eiwit", "g")}{f("kcal", "Energie", "kcal")}{f("carbs", "Koolhydraten", "g")}{f("fat", "Vet", "g")}{f("serving", "Portie", "g")}</div>
      <div className="grid grid-cols-[auto_1fr] gap-2"><Button onClick={cancel}>Terug</Button><Button type="submit" variant="primary" disabled={a.pending || v.name.trim().length < 2 || parseNum(v.protein) === null}>Opslaan</Button></div>
    </form>
  );
}
