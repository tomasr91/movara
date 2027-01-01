import { ChevronDown, Trash2 } from "lucide-react";
import { useRouter, useSearchParams, usePathname } from "~/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { isMeal, SNACKS } from "@/lib/domain/food-plan";
import type { QuickFood } from "@/lib/domain/quick-foods";
import { dec, inputNum, int, parseNum } from "@/lib/format";
import { addFreeEntries, deleteEntries, deleteEntry, saveMeal, updateEntry } from "@/server/actions/nutrition";
import type { Entry, Food, Meal } from "@/server/nutrition";
import { Field, Input, NumberInput, Sheet, useAction } from "./client";
import { QuickFoods } from "./quick-foods";
import { Button, Card } from "./ui";

type Props = { date: string; entries: Entry[]; foods: Food[]; meals: Meal[]; quick: QuickFood[]; kcal: boolean; children: ReactNode };
const prot = (n: number) => `${dec(n, n < 10 ? 1 : 0)} g`;

/** Alles over eten op één dag: de stand (`children`), de knoppen en wat er al staat. */
export function FoodDay(p: Props) {
  const q = useSearchParams(), path = usePathname(), router = useRouter(), asked = path === "/" && q.get("toevoegen") === "1", [edit, setEdit] = useState<Entry | null>(null), [saving, setSaving] = useState(false), [loose, setLoose] = useState(false);
  const setOpen = (o: boolean) => { setLoose(o); if (!o && asked) { const n = new URLSearchParams(q); n.delete("toevoegen"); router.replace(n.size ? `${path}?${n}` : path, { scroll: false }); } };
  return (
    <div>
      <Card>{p.children}<QuickFoods items={p.quick} foods={p.foods} meals={p.meals} entries={p.entries} date={p.date} grams={() => setOpen(true)} />
        <Eaten entries={p.entries} kcal={p.kcal} edit={setEdit} save={() => setSaving(true)} /></Card>
      <Sheet open={loose || asked} onOpenChange={setOpen} title="Gram eiwit toevoegen"><Loose date={p.date} kcal={p.kcal} done={() => setOpen(false)} /></Sheet>
      <Sheet open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={edit?.name ?? ""}>{edit && <EditEntry key={edit.id} e={edit} done={() => setEdit(null)} />}</Sheet>
      <Sheet open={saving} onOpenChange={setSaving} title="Bewaar als maaltijd" description="Voeg deze producten later in één tik samen toe."><SaveMeal entries={p.entries.filter((e) => e.foodId)} done={() => setSaving(false)} /></Sheet>
    </div>
  );
}

/** Wat er al in staat, achter een vaste kleine regel die nooit meegroeit. Een tik klapt de lijst open om iets aan te passen. */
function Eaten({ entries, kcal, edit, save }: Pick<Props, "entries" | "kcal"> & { edit: (e: Props["entries"][number]) => void; save: () => void }) {
  return (
    <details data-testid="gegeten" className="group -mb-2 mt-3 border-t text-sm">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-fg-2 [&::-webkit-details-marker]:hidden"><span className="flex-1">Gegeten</span><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
      {!entries.length && <p className="pb-3 text-fg-2">Nog niets ingevuld.</p>}
      <div className="pb-1">{entries.map((e) => <button key={e.id} type="button" onClick={() => edit(e)} className="-mx-2 flex min-h-10 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-[10px] px-2 text-left hover:bg-raised"><span className="min-w-0 truncate"><span className="font-medium">{e.name}</span> <span className="text-fg-2">{[e.grams && `${dec(e.grams, 0)} g`, kcal && e.kcal !== null && `${int(e.kcal)} kcal`, e.origin === "photo" && "schatting"].filter(Boolean).join(", ") || (isMeal(e.name) ? "" : "Losse invoer")}</span></span><span className="figure shrink-0">{prot(e.protein)}</span></button>)}
        {entries.length > 0 && <p className="flex min-h-10 items-center justify-between gap-3 text-fg-2"><span>Kleine dingen tussendoor</span><span className="figure shrink-0">{prot(SNACKS)}</span></p>}</div>
      {entries.some((e) => e.foodId) && <Button variant="ghost" size="sm" className="-ml-3" onClick={save}>Bewaar als maaltijd</Button>}
    </details>
  );
}

/** Alleen een aantal gram eiwit, zonder product. */
function Loose({ date, kcal, done }: { date: string; kcal: boolean; done: () => void }) {
  const [name, setName] = useState(""), [p, setP] = useState(""), [k, setK] = useState(""), n = parseNum(p), undo = useAction(deleteEntries, { success: "Weer weggehaald" });
  const a = useAction(addFreeEntries, { done: (d) => { toast.success(`${dec(n ?? 0)} g eiwit toegevoegd`, { action: { label: "Ongedaan maken", onClick: () => undo.run({ ids: d.ids }) } }); done(); } });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n) a.run({ date, items: [{ name: name.trim() || "Eiwit", grams: null, protein: n, kcal: parseNum(k) }] }); }}>
      <Field label="Eiwit">{(id) => <NumberInput id={id} unit="g" autoFocus value={p} onChange={(e) => setP(e.target.value)} />}</Field>
      {kcal && <Field label="Energie, optioneel">{(id) => <NumberInput id={id} unit="kcal" value={k} onChange={(e) => setK(e.target.value)} />}</Field>}
      <Field label="Omschrijving, optioneel">{(id) => <Input id={id} maxLength={120} placeholder="Bijv. uit eten" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || !n || n <= 0}>Toevoegen</Button>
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
