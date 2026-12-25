"use client";
import { ChevronRight, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { MAX_QUICK_FOODS, portionText, type QuickFood, type QuickFoodView } from "@/lib/domain/quick-foods";
import { dec, inputNum, parseNum } from "@/lib/format";
import { addEntry, deleteEntry, saveQuickFoods } from "@/server/actions/nutrition";
import type { Food } from "@/server/nutrition";
import { Field, Input, NumberInput, Sheet, useAction } from "./client";
import { FoodForm } from "./forms/food-form";
import { Button, Rows } from "./ui";

/** Vaste producten met één tik op vandaag. Portie en product zijn per knop aan te passen. */
export function QuickFoods({ items, foods, date }: { items: QuickFoodView[]; foods: Food[]; date: string }) {
  const [open, setOpen] = useState(false), undo = useAction(deleteEntry, { success: "Weer weggehaald" });
  const add = useAction(addEntry, { done: (d) => { toast.success(`${dec(d.protein)} g eiwit toegevoegd`, { action: { label: "Ongedaan maken", onClick: () => undo.run({ id: d.id }) } }); } });
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        {items.map((q) => (
          <button key={`${q.foodId}-${q.label}`} type="button" disabled={add.pending} aria-label={`${q.label} toevoegen, ${q.portion}`} onClick={() => add.run({ foodId: q.foodId, grams: q.grams, date })}
            className="flex min-h-16 min-w-0 items-center justify-between gap-2 rounded-xl border bg-raised px-3 py-2 text-left transition-colors duration-150 hover:border-line-strong active:bg-track">
            <span className="min-w-0"><span className="block truncate font-semibold">{q.label}</span><span className="block truncate text-2xs text-fg-2">{q.portion}</span></span>
            <span className="shrink-0 text-right"><span className="figure block text-accent-text">+{dec(q.protein, 0)} g</span>{q.today > 0 && <span className="block text-2xs text-fg-2">{q.today}×</span>}</span>
          </button>))}
      </div>
      <div className="-mb-2 mt-1 flex items-center justify-between gap-2"><Button variant="ghost" size="sm" className="-ml-2" onClick={() => setOpen(true)}><SlidersHorizontal />Producten en porties</Button><Link href="/voeding?toevoegen=1" className="inline-flex min-h-10 items-center text-sm font-medium text-accent-text">Iets anders</Link></div>
      <Sheet open={open} onOpenChange={setOpen} title="Producten en porties" description="Kies welke producten op Home staan en hoe groot je portie is.">{open && <Edit items={items} foods={foods} />}</Sheet>
    </div>
  );
}

function Edit({ items, foods }: { items: QuickFood[]; foods: Food[] }) {
  const [at, setAt] = useState<number | null>(null), save = useAction(saveQuickFoods, { success: "Opgeslagen", done: () => setAt(null) });
  const list = items.map(({ foodId, label, grams }) => ({ foodId, label, grams })), byId = new Map(foods.map((f) => [f.id, f]));
  if (at !== null) return <EditOne key={at} item={list[at] ?? null} foods={foods} pending={save.pending} back={() => setAt(null)}
    save={(q) => save.run({ items: at < list.length ? list.map((x, i) => (i === at ? q : x)) : [...list, q] })} remove={at < list.length ? () => save.run({ items: list.filter((_, i) => i !== at) }) : undefined} />;
  return (
    <div className="space-y-3">
      {list.length > 0 && <Rows>{list.map((q, i) => { const f = byId.get(q.foodId)!; return (
        <button key={i} type="button" onClick={() => setAt(i)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{q.label}</span><span className="block truncate text-sm text-fg-2">{f.name}, {portionText(q.grams, f.servingG, f.servingLabel)}</span></span><ChevronRight className="size-5 shrink-0 text-fg-3" strokeWidth={1.75} /></button>); })}</Rows>}
      {list.length < MAX_QUICK_FOODS && <Button className="w-full" onClick={() => setAt(list.length)}><Plus />Snelknop toevoegen</Button>}
    </div>
  );
}

function EditOne({ item, foods, pending, back, save, remove }: { item: QuickFood | null; foods: Food[]; pending: boolean; back: () => void; save: (q: QuickFood) => void; remove?: () => void }) {
  const [id, setId] = useState(item?.foodId ?? null), [label, setLabel] = useState(item?.label ?? ""), [grams, setGrams] = useState(inputNum(item?.grams)), [picking, setPicking] = useState(!item), [create, setCreate] = useState(false), [q, setQ] = useState("");
  const found = useMemo(() => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return foods.filter((f) => w.every((x) => f.name.toLowerCase().includes(x))).sort((a, b) => Number(b.own) - Number(a.own) || b.uses - a.uses).slice(0, 30); }, [q, foods]);
  const food = foods.find((f) => f.id === id), g = parseNum(grams);
  const choose = (foodId: string, f?: Food) => { setId(foodId); setPicking(false); setCreate(false); if (f?.servingG && (!item || !grams)) setGrams(inputNum(f.servingG)); if (f && !label) setLabel(f.name.slice(0, 24)); };
  if (create) return <FoodForm name={q} done={(x) => choose(x)} cancel={() => setCreate(false)} />;
  if (picking) return (
    <div className="min-h-[22rem]">
      <div className="relative mb-2"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-fg-3" strokeWidth={1.75} /><Input aria-label="Product zoeken" placeholder="Zoek een product" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" /></div>
      <ul className="-mx-2">{found.map((f) => <li key={f.id}><button type="button" onClick={() => choose(f.id, f)} className="w-full rounded-lg px-2 py-2 text-left hover:bg-raised"><span className="block truncate font-medium">{f.name}</span><span className="text-sm text-fg-2">{dec(f.protein)} g eiwit per 100 g</span></button></li>)}</ul>
      {!found.length && <p className="py-6 text-center text-fg-2">Geen product gevonden.</p>}
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2"><Button onClick={() => (id ? setPicking(false) : back())}>Terug</Button><Button onClick={() => setCreate(true)}><Plus />Eigen product, van het etiket</Button></div>
    </div>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (id && g) save({ foodId: id, label: label.trim() || food?.name.slice(0, 24) || "", grams: g }); }}>
      <div><p className="mb-1.5 text-sm font-medium">Product</p><button type="button" onClick={() => setPicking(true)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[10px] border border-line-strong px-3 py-2 text-left hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{food?.name ?? "Nieuw product"}</span>{food && <span className="text-sm text-fg-2">{dec(food.protein)} g eiwit per 100 g</span>}</span><span className="shrink-0 text-sm font-medium text-accent-text">Wijzigen</span></button></div>
      <Field label="Naam op de knop">{(i) => <Input id={i} maxLength={24} value={label} onChange={(e) => setLabel(e.target.value)} />}</Field>
      <Field label="Standaardportie" hint={food && g ? `Dat is ${dec((food.protein * g) / 100)} g eiwit per keer.` : undefined}>{(i) => <NumberInput id={i} unit="g" value={grams} onFocus={(e) => e.target.select()} onChange={(e) => setGrams(e.target.value)} />}</Field>
      <div className="grid grid-cols-[auto_1fr] gap-2"><Button onClick={back}>Terug</Button><Button type="submit" variant="primary" disabled={pending || !id || !g || g <= 0}>Opslaan</Button></div>
      {remove && <Button variant="danger" className="w-full" disabled={pending} onClick={remove}><Trash2 />Van Home halen</Button>}
    </form>
  );
}
