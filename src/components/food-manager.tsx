"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { dec } from "@/lib/format";
import { addMeal, archiveFood, deleteMeal } from "@/server/actions/nutrition";
import type { Food, Meal } from "@/server/nutrition";
import { ConfirmButton, Sheet, useAction } from "./client";
import { FoodForm } from "./forms/food-form";
import { Button, Card, Empty, LinkButton, Rows, Section } from "./ui";

export function FoodManager({ meals, own, today }: { meals: Meal[]; own: Food[]; today: string }) {
  const add = useAction(addMeal, { success: "Toegevoegd aan vandaag" }), del = useAction(deleteMeal, { success: "Maaltijd verwijderd" }), arch = useAction(archiveFood, { success: "Product verwijderd" }), [food, setFood] = useState<Food | "new" | null>(null);
  return (
    <>
      {meals.length ? <div className="space-y-3">{meals.map((m) => <Card key={m.id} className="p-4 sm:p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{m.name}</h2><p className="text-sm text-fg-2"><span className="figure text-fg">{dec(m.protein, 0)} g</span> eiwit</p></div><div className="flex gap-1"><Button size="sm" disabled={add.pending} onClick={() => add.run({ mealId: m.id, date: today })}><Plus />Vandaag</Button><ConfirmButton variant="ghost" size="icon-sm" aria-label={`${m.name} verwijderen`} title={`${m.name} verwijderen?`} text="Wat je al hebt vastgelegd blijft staan." confirm="Verwijderen" onConfirm={() => del.run({ id: m.id })}><Trash2 /></ConfirmButton></div></div><p className="mt-2 text-sm text-fg-2">{m.items.map((i) => `${i.name} ${dec(i.grams, 0)} g`).join(", ")}</p></Card>)}</div>
        : <Empty title="Nog geen maaltijden" text="Leg een dag vast en kies daar Bewaar als maaltijd. Daarna voeg je hem in één tik toe." action={<LinkButton href="/voeding">Naar vandaag</LinkButton>} />}
      <Section title="Eigen producten" action={<Button size="sm" onClick={() => setFood("new")}><Plus />Product</Button>}>
        {own.length ? <Rows>{own.map((f) => <div key={f.id} className="flex items-center justify-between gap-2 py-1.5 pl-4 pr-2"><button type="button" className="min-w-0 flex-1 text-left" onClick={() => setFood(f)}><span className="block truncate font-medium">{f.name}</span><span className="text-sm text-fg-2">{dec(f.protein)} g eiwit per 100 g</span></button><Button variant="ghost" size="icon" aria-label={`${f.name} verwijderen`} disabled={arch.pending} onClick={() => arch.run({ id: f.id })}><Trash2 /></Button></div>)}</Rows> : <p className="text-fg-2">Mist er iets in de lijst? Voeg het toe met de waarden van het etiket.</p>}
      </Section>
      <Sheet open={!!food} onOpenChange={(o) => !o && setFood(null)} title={food === "new" ? "Eigen product" : "Product aanpassen"}>{food && <FoodForm food={food === "new" ? undefined : food} done={() => setFood(null)} cancel={() => setFood(null)} />}</Sheet>
    </>
  );
}
