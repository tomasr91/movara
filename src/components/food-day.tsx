"use client";
import { Plus, Search, Star, Trash2 } from "lucide-react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { proteinOf, type QuickFood } from "@/lib/domain/quick-foods";
import { dec, inputNum, int, parseNum } from "@/lib/format";
import { addEntry, addFreeEntries, addNewFood, deleteEntry, saveMeal, toggleFavorite, updateEntry } from "@/server/actions/nutrition";
import type { Entry, Food, Meal } from "@/server/nutrition";
import { Choice, Field, Input, NumberInput, Sheet, Switch, useAction } from "./client";
import { QuickFoods } from "./quick-foods";
import { Button, Card, Rows, Section } from "./ui";

type Props = { date: string; entries: Entry[]; foods: Food[]; meals: Meal[]; quick: QuickFood[]; kcal: boolean; children: ReactNode };
const prot = (n: number) => `${dec(n, n < 10 ? 1 : 0)} g`;

/** Alles over eten op één dag: de stand (`children`), de knoppen en wat er al staat. */
export function FoodDay(p: Props) {
  const q = useSearchParams(), path = usePathname(), router = useRouter(), asked = path === "/" && q.get("toevoegen") === "1", [opened, setOpened] = useState(false), [edit, setEdit] = useState<Entry | null>(null), [saving, setSaving] = useState(false);
  const setOpen = (o: boolean) => { setOpened(o); if (!o && asked) { const n = new URLSearchParams(q); n.delete("toevoegen"); router.replace(n.size ? `${path}?${n}` : path, { scroll: false }); } };
  return (
    <div>
      <Card>{p.children}<QuickFoods items={p.quick} foods={p.foods} meals={p.meals} entries={p.entries} date={p.date} other={() => setOpen(true)} /></Card>
      <Section title="Gegeten" className="mt-5" action={p.entries.some((e) => e.foodId) ? <Button variant="ghost" size="sm" onClick={() => setSaving(true)}>Bewaar als maaltijd</Button> : undefined}>
        {p.entries.length ? <Rows>{p.entries.map((e) => <button key={e.id} type="button" onClick={() => setEdit(e)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{e.name}</span><span className="text-sm text-fg-2">{[e.grams && `${dec(e.grams, 0)} g`, p.kcal && e.kcal !== null && `${int(e.kcal)} kcal`, e.origin === "photo" && "schatting"].filter(Boolean).join(", ") || "Losse invoer"}</span></span><span className="figure shrink-0">{prot(e.protein)}</span></button>)}</Rows>
          : <p className="rounded-2xl border border-dashed border-line-strong px-5 py-6 text-center text-fg-2">Op deze dag staat nog niets.</p>}
      </Section>
      <Sheet open={opened || asked} onOpenChange={setOpen} title="Voeding toevoegen"><AddFood quick={p.quick} date={p.date} foods={p.foods} kcal={p.kcal} done={() => setOpen(false)} /></Sheet>
      <Sheet open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={edit?.name ?? ""}>{edit && <EditEntry key={edit.id} e={edit} done={() => setEdit(null)} />}</Sheet>
      <Sheet open={saving} onOpenChange={setSaving} title="Bewaar als maaltijd" description="Voeg deze producten later in één tik samen toe."><SaveMeal entries={p.entries.filter((e) => e.foodId)} done={() => setSaving(false)} /></Sheet>
    </div>
  );
}

function AddFood({ date, foods, quick, kcal, done }: Pick<Props, "date" | "foods" | "quick" | "kcal"> & { done: () => void }) {
  const [tab, setTab] = useState<"zoek" | "los">("zoek"), [q, setQ] = useState(""), [pick, setPick] = useState<Food | null>(null), [create, setCreate] = useState(false);
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return foods.filter((f) => f.favorite || f.lastUsed).sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.lastUsed ?? "").localeCompare(a.lastUsed ?? "")).slice(0, 25);
    return foods.filter((f) => words.every((w) => f.name.toLowerCase().includes(w))).sort((a, b) => Number(b.name.toLowerCase().startsWith(words[0])) - Number(a.name.toLowerCase().startsWith(words[0])) || b.uses - a.uses).slice(0, 40);
  }, [q, foods]);
  const fav = useAction(toggleFavorite);
  if (pick) return <Amount food={pick} hasButton={quick.some((x) => x.foodId === pick.id)} date={date} kcal={kcal} back={() => setPick(null)} done={done} />;
  if (create) return <NewFood name={q} date={date} kcal={kcal} back={() => setCreate(false)} done={done} />;
  return (
    <div className="min-h-[22rem]">
      <Choice label="Manier" className="mb-4" value={tab} onChange={setTab} options={[{ value: "zoek", label: "Product" }, { value: "los", label: "Los eiwit" }]} />
      {tab === "zoek" && <>
        <div className="relative mb-2"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-fg-3" strokeWidth={1.75} /><Input aria-label="Product zoeken" placeholder="Zoek een product" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" /></div>
        {!q && list.length > 0 && <p className="mb-1 mt-3 text-sm font-medium text-fg-2">Favorieten en recent</p>}
        <ul className="-mx-2">{list.map((f) => <li key={f.id} className="flex items-center rounded-lg hover:bg-raised"><button type="button" onClick={() => setPick(f)} className="min-w-0 flex-1 px-2 py-2 text-left"><span className="block truncate font-medium">{f.name}</span><span className="text-sm text-fg-2">{dec(f.protein)} g eiwit per 100 g</span></button><button type="button" aria-label={`${f.name} als favoriet`} aria-pressed={f.favorite} disabled={fav.pending} onClick={() => fav.run({ foodId: f.id, on: !f.favorite })} className="grid size-11 place-items-center text-fg-3"><Star className={cn("size-5", f.favorite && "fill-accent text-accent")} strokeWidth={1.75} /></button></li>)}</ul>
        {!list.length && <p className="py-6 text-center text-fg-2">{q ? "Geen product gevonden." : "Zoek een product of voeg zelf een nieuw toe. Wat je gebruikt, staat hier de volgende keer bovenaan."}</p>}
        <Button className="mt-3 w-full" onClick={() => setCreate(true)}><Plus />Nieuw product</Button>
      </>}
      {tab === "los" && <Loose date={date} kcal={kcal} done={done} />}
    </div>
  );
}

function Amount({ food: f, hasButton, date, kcal, back, done }: { food: Food; hasButton: boolean; date: string; kcal: boolean; back: () => void; done: () => void }) {
  const [g, setG] = useState(inputNum(f.lastGrams ?? f.servingG ?? 100)), n = parseNum(g), [button, setButton] = useState(false), a = useAction(addEntry, { success: (d) => `${prot(d.protein)} eiwit toegevoegd`, done });
  const quick = [...new Set([f.lastGrams, f.servingG, f.servingG && f.servingG * 2, 100].filter((x): x is number => !!x))].slice(0, 4);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n) a.run({ foodId: f.id, date, grams: n, button }); }}>
      <div><p className="text-lg font-semibold">{f.name}</p><p className="text-sm text-fg-2">{[`${dec(f.protein)} g eiwit`, kcal && f.kcal !== null && `${dec(f.kcal, 0)} kcal`, kcal && f.carbs !== null && `${dec(f.carbs)} g koolhydraten`, kcal && f.fat !== null && `${dec(f.fat)} g vet`].filter(Boolean).join(", ")} per 100 g</p></div>
      <Field label="Hoeveelheid">{(id) => <NumberInput id={id} unit="g" autoFocus value={g} onFocus={(e) => e.target.select()} onChange={(e) => setG(e.target.value)} />}</Field>
      <div className="flex flex-wrap gap-2">{quick.map((x) => <Button key={x} size="sm" onClick={() => setG(inputNum(x))}>{dec(x)} g{x === f.servingG && f.servingLabel ? `, ${f.servingLabel}` : ""}</Button>)}</div>
      <p className="figure text-3xl" aria-live="polite">{n ? dec((f.protein * n) / 100) : "0"}<span className="ml-1 text-base font-normal text-fg-2">g eiwit{kcal && f.kcal !== null && n ? `, ${dec((f.kcal * n) / 100, 0)} kcal` : ""}</span></p>
      {!hasButton && <Switch checked={button} onChange={setButton} label="Knop op Home" hint="Volgende keer voeg je deze portie in één tik toe." />}
      <div className="grid grid-cols-[auto_1fr] gap-2"><Button onClick={back}>Terug</Button><Button type="submit" variant="primary" disabled={a.pending || !n || n <= 0}>Toevoegen</Button></div>
    </form>
  );
}

/** Nieuw product op het moment dat je het eet: naam, eiwit en vaste portie. Het staat meteen op de dag en als knop op Home. */
function NewFood({ name, date, kcal, back, done }: { name: string; date: string; kcal: boolean; back: () => void; done: () => void }) {
  const [v, set] = useState({ name, grams: "", protein: "", kcal: "" }), [per, setPer] = useState<"portion" | "100">("portion"), [button, setButton] = useState(true), g = parseNum(v.grams), p = parseNum(v.protein), a = useAction(addNewFood, { success: (d) => `${prot(d.protein)} eiwit toegevoegd`, done });
  const ok = v.name.trim().length > 1 && !!g && g > 0 && p !== null;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) a.run({ date, name: v.name, grams: g, protein: p, kcal: parseNum(v.kcal), per, button }); }}>
      <Field label="Naam">{(id) => <Input id={id} maxLength={80} placeholder="Bijv. skyr" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} />}</Field>
      <Field label="Vaste portie">{(id) => <NumberInput id={id} unit="g" value={v.grams} onChange={(e) => set({ ...v, grams: e.target.value })} />}</Field>
      <Choice label="Waarden gelden" value={per} onChange={setPer} options={[{ value: "portion", label: "Per portie" }, { value: "100", label: "Per 100 gram" }]} />
      <Field label="Eiwit" hint={per === "100" && g && p !== null ? `Dat is ${dec(proteinOf({ protein: p }, g))} g eiwit per keer.` : "Een schatting is genoeg."}>{(id) => <NumberInput id={id} unit="g" value={v.protein} onChange={(e) => set({ ...v, protein: e.target.value })} />}</Field>
      {kcal && <Field label="Energie, optioneel">{(id) => <NumberInput id={id} unit="kcal" value={v.kcal} onChange={(e) => set({ ...v, kcal: e.target.value })} />}</Field>}
      <Switch checked={button} onChange={setButton} label="Knop op Home" hint="Volgende keer voeg je deze portie in één tik toe." />
      <div className="grid grid-cols-[auto_1fr] gap-2"><Button onClick={back}>Terug</Button><Button type="submit" variant="primary" disabled={a.pending || !ok}>Toevoegen</Button></div>
    </form>
  );
}

function Loose({ date, kcal, done }: { date: string; kcal: boolean; done: () => void }) {
  const [name, setName] = useState(""), [p, setP] = useState(""), [k, setK] = useState(""), a = useAction(addFreeEntries, { success: "Toegevoegd", done });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const v = parseNum(p); if (v !== null) a.run({ date, items: [{ name: name.trim() || "Losse invoer", grams: null, protein: v, kcal: parseNum(k) }] }); }}>
      <Field label="Eiwit">{(id) => <NumberInput id={id} unit="g" value={p} onChange={(e) => setP(e.target.value)} />}</Field>
      {kcal && <Field label="Energie, optioneel">{(id) => <NumberInput id={id} unit="kcal" value={k} onChange={(e) => setK(e.target.value)} />}</Field>}
      <Field label="Omschrijving, optioneel">{(id) => <Input id={id} maxLength={120} placeholder="Bijv. uit eten" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || parseNum(p) === null}>Toevoegen</Button>
    </form>
  );
}

function EditEntry({ e, done }: { e: Entry; done: () => void }) {
  const [g, setG] = useState(inputNum(e.grams)), n = parseNum(g), up = useAction(updateEntry, { success: "Aangepast", done }), del = useAction(deleteEntry, { success: "Verwijderd", done });
  return (
    <form className="space-y-4" onSubmit={(x) => { x.preventDefault(); if (n) up.run({ id: e.id, grams: n }); }}>
      {e.grams ? <><Field label="Hoeveelheid">{(id) => <NumberInput id={id} unit="g" value={g} onFocus={(x) => x.target.select()} onChange={(x) => setG(x.target.value)} />}</Field><p className="text-fg-2"><span className="figure text-fg">{n ? dec((e.protein / e.grams) * n) : 0} g</span> eiwit</p></> : <p className="text-fg-2">Losse invoer van {dec(e.protein)} g eiwit.</p>}
      <div className={cn("grid gap-2", e.grams && "grid-cols-2")}><Button variant="danger" disabled={del.pending} onClick={() => del.run({ id: e.id })}><Trash2 />Verwijderen</Button>{e.grams ? <Button type="submit" variant="primary" disabled={up.pending || !n || n <= 0}>Opslaan</Button> : null}</div>
    </form>
  );
}

function SaveMeal({ entries, done }: { entries: Entry[]; done: () => void }) {
  const [name, setName] = useState(""), [ids, setIds] = useState<string[]>([]), a = useAction(saveMeal, { success: "Maaltijd bewaard", done });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ name, entryIds: ids }); }}>
      <Field label="Naam">{(id) => <Input id={id} maxLength={60} placeholder="Bijv. ontbijt" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <fieldset><legend className="mb-1 text-sm font-medium">Producten</legend>{entries.map((e) => <label key={e.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={ids.includes(e.id)} onChange={(x) => setIds(x.target.checked ? [...ids, e.id] : ids.filter((i) => i !== e.id))} /><span className="flex-1">{e.name}</span><span className="figure text-sm font-normal text-fg-2">{dec(e.grams ?? 0, 0)} g</span></label>)}</fieldset>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || !name.trim() || !ids.length}>Bewaren</Button>
    </form>
  );
}
