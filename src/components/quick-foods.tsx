import { CalendarCheck, ChevronDown, ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "~/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { DINNERS, MEAL_NAME } from "@/lib/domain/food-plan";
import { dailyLeft, layoutQuickFoods, portionText, proteinOf, putQuickFood, servings, type QuickFood } from "@/lib/domain/quick-foods";
import { dec, inputNum, int, parseNum } from "@/lib/format";
import { addEntries, addFreeEntries, addMeal, deleteEntries, saveQuickFoods } from "@/server/actions/nutrition";
import type { Entry, Food, Meal } from "@/server/nutrition";
import { Field, Input, NumberInput, Sheet, Switch, useAction } from "./client";
import { FoodForm } from "./forms/food-form";
import { Button, Rows, Section } from "./ui";

const TILE = "flex min-h-12 min-w-0 items-center gap-2 rounded-xl border bg-raised px-3 text-left max-sm:last:odd:col-span-2 lg:last:odd:col-span-2 transition-colors duration-150 hover:border-line-strong active:bg-track";
type At = number | "nieuw";
const and = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} en ${n.at(-1)}` : n[0]);

/** Vaste porties in één tik op de gekozen dag. Bovenaan wat je vaak neemt, de rest en eigen maaltijden onder Meer. */
export function QuickFoods({ items, foods, meals, entries, date, grams }: { items: QuickFood[]; foods: Food[]; meals: Meal[]; entries: Entry[]; date: string; grams: () => void }) {
  const [at, setAt] = useState<At | null>(null), [menu, setMenu] = useState(false), [dinner, setDinner] = useState(false), [size, setSize] = useState<QuickFood | null>(null), undo = useAction(deleteEntries, { success: "Weer weggehaald" }), add = useAction(addEntries), meal = useAction(addMeal), free = useAction(addFreeEntries);
  const byId = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]), { top, more } = layoutQuickFoods(items), daily = dailyLeft(items, entries);
  const gram = (q: QuickFood) => proteinOf(byId.get(q.foodId)!, q.grams), busy = add.pending || meal.pending || free.pending;
  const added = (text: string) => (d: { ids: string[] }) => { toast.success(`${text} toegevoegd`, { action: { label: "Ongedaan maken", onClick: () => undo.run({ ids: d.ids }) } }); };
  const take = (list: QuickFood[], text: string) => add.run({ date, items: list.map((q) => ({ foodId: q.foodId, grams: q.grams })) }, added(text));
  return (
    <div>
      {daily.length > 0 && (
        <button type="button" disabled={busy} aria-label="Dagelijkse dingen toevoegen" onClick={() => take(daily, daily.length === 1 ? daily[0].label : "Je dagelijkse dingen")} className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-xl border border-accent px-3 py-2 text-left transition-colors duration-150 hover:bg-raised active:bg-track">
          <CalendarCheck className="size-5 shrink-0 text-accent-text" strokeWidth={1.75} /><span className="min-w-0 flex-1"><span className="block font-semibold">Elke dag</span><span className="block text-sm text-fg-2">{and(daily.map((q, i) => (i ? q.label.toLowerCase() : q.label)))}</span></span><Grams n={daily.reduce((n, q) => n + gram(q), 0)} />
        </button>)}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        {top.map(({ item: q, at }) => servings(q).length ? <Ask key={at} name={q.label} disabled={busy} onClick={() => setSize(q)} /> : (
          <button key={at} type="button" disabled={busy} aria-label={`${q.label} toevoegen, ${int(gram(q))} g eiwit`} onClick={() => take([q], q.label)}
            className={TILE}>
            <Plus className="size-[18px] shrink-0 text-accent-text" /><span className="line-clamp-2 min-w-0 flex-1 font-semibold leading-tight">{q.label}</span><Grams n={gram(q)} />
          </button>))}
        <Ask name={MEAL_NAME} disabled={busy} onClick={() => setDinner(true)} />
      </div>
      {(more.length > 0 || meals.length > 0) && <button type="button" aria-expanded={menu} onClick={() => setMenu(!menu)} className="mt-2 flex min-h-12 w-full items-center justify-between rounded-xl border px-3 text-left font-medium hover:bg-raised">Meer<ChevronDown className={cn("size-5 text-fg-3 transition-transform duration-150", menu && "rotate-180")} strokeWidth={1.75} /></button>}
      {menu && (more.length > 0 || meals.length > 0) && (
        <ul className="mt-2 rounded-xl border py-1">
          {more.map(({ item: q, at }) => { const f = byId.get(q.foodId)!; return (
            <li key={at} className="flex items-center pr-1">
              <Row name={q.label} sub={portionText(q.grams, f.servingG, f.servingLabel)} n={gram(q)} disabled={busy} onClick={() => (servings(q).length ? setSize(q) : take([q], q.label))} />
              <Button variant="ghost" size="icon" aria-label={`${q.label} aanpassen`} onClick={() => setAt(at)}><Pencil className="text-fg-3" /></Button>
            </li>); })}
          {meals.map((m) => <li key={m.id}><Row name={m.name} sub={m.items.map((x) => x.name.toLowerCase()).join(", ")} n={m.protein} disabled={busy} onClick={() => meal.run({ mealId: m.id, date }, added(m.name))} /></li>)}
          {meals.length > 0 && <li className="px-3 py-2"><Link href="/instellingen/voeding" className="text-sm font-medium text-accent-text">Maaltijden beheren</Link></li>}
        </ul>)}
      <Button size="lg" className="mt-2 w-full" onClick={grams}><Plus />Gram eiwit</Button>
      <Sheet open={dinner} onOpenChange={setDinner} title={MEAL_NAME}>
        <ul className="-mx-2">{DINNERS.map((x) => <li key={x.label}><Row name={x.label} sub={x.example} n={x.protein} disabled={busy} onClick={() => { setDinner(false); free.run({ date, items: [{ name: MEAL_NAME, grams: null, protein: x.protein, kcal: null }] }, added(MEAL_NAME)); }} /></li>)}</ul>
      </Sheet>
      <Sheet open={!!size} onOpenChange={(o) => !o && setSize(null)} title={size?.label ?? ""}>
        {size && <ul className="-mx-2">{servings(size).map((x) => { const q = { ...size, grams: x.grams }; return <li key={x.label}><Row name={x.label} sub={`${dec(x.grams, 0)} g`} n={gram(q)} disabled={busy} onClick={() => { setSize(null); take([q], q.label); }} /></li>; })}</ul>}
      </Sheet>
      <EditSheet items={items} foods={foods} at={at} close={() => setAt(null)} once={(q) => { take([q], q.label); setAt(null); }} />
    </div>
  );
}
/** Een knop die eerst vraagt hoeveel. */
const Ask = ({ name, ...x }: { name: string } & React.ComponentProps<"button">) => <button type="button" {...x} className={TILE}><Plus className="size-[18px] shrink-0 text-accent-text" /><span className="line-clamp-2 min-w-0 flex-1 font-semibold leading-tight">{name}</span><ChevronRight aria-hidden className="size-[18px] shrink-0 text-fg-3" strokeWidth={1.75} /></button>;
const Grams = ({ n }: { n: number }) => <span className="figure shrink-0 text-sm text-fg-2">{int(n)} g</span>;
const Row = ({ name, sub, n, ...x }: { name: string; sub: string; n: number } & React.ComponentProps<"button">) => <button type="button" aria-label={`${name} toevoegen, ${int(n)} g eiwit`} {...x} className="flex min-h-12 w-full min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-1.5 text-left hover:bg-raised active:bg-track"><Plus className="size-[18px] shrink-0 text-accent-text" /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{name}</span><span className="block truncate text-sm text-fg-2">{sub}</span></span><Grams n={n} /></button>;

/** Eén knop aanpassen, of een nieuwe maken. `once` ontbreekt waar je niets op een dag kunt zetten. */
function EditSheet({ items, foods, at, close, once }: { items: QuickFood[]; foods: Food[]; at: At | null; close: () => void; once?: (q: QuickFood) => void }) {
  const save = useAction(saveQuickFoods, { success: "Opgeslagen", done: close });
  return (
    <Sheet open={at !== null} onOpenChange={(o) => !o && close()} title={typeof at === "number" ? items[at]?.label ?? "" : "Nieuwe knop"}>
      {at !== null && <EditOne key={at} item={at === "nieuw" ? null : items[at]} foods={foods} pending={save.pending} back={close} once={once}
        save={(q) => save.run({ items: putQuickFood(items, at === "nieuw" ? null : at, q) })} remove={at === "nieuw" ? undefined : () => save.run({ items: items.filter((_, i) => i !== at) })} />}
    </Sheet>
  );
}

/** Alle knoppen met hun vaste portie, bij Instellingen. Op Home staat hier bewust niets over. */
export function QuickButtons({ items, foods }: { items: QuickFood[]; foods: Food[] }) {
  const [at, setAt] = useState<At | null>(null), byId = new Map(foods.map((f) => [f.id, f])), { top, more } = layoutQuickFoods(items);
  const row = ({ item: q, at: i }: { item: QuickFood; at: number }) => { const f = byId.get(q.foodId)!; return (
    <button key={i} type="button" onClick={() => setAt(i)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{q.label}</span><span className="block truncate text-sm text-fg-2">{f.name}, {portionText(q.grams, f.servingG, f.servingLabel)}{q.daily ? ", elke dag" : ""}</span></span><ChevronRight className="size-5 shrink-0 text-fg-3" strokeWidth={1.75} /></button>); };
  return (
    <Section title="Knoppen op Home" action={<Button size="sm" onClick={() => setAt("nieuw")}><Plus />Knop</Button>}>
      <div className="space-y-3">
        {top.length > 0 && <Rows>{top.map(row)}</Rows>}
        {more.length > 0 && <><p className="text-sm font-medium text-fg-2">Onder Meer</p><Rows>{more.map(row)}</Rows></>}
      </div>
      <EditSheet items={items} foods={foods} at={at} close={() => setAt(null)} />
    </Section>
  );
}

function EditOne({ item, foods, pending, back, save, remove, once }: { item: QuickFood | null; foods: Food[]; pending: boolean; back: () => void; save: (q: QuickFood) => void; remove?: () => void; once?: (q: QuickFood) => void }) {
  const [top, setTop] = useState(item?.top ?? true), [daily, setDaily] = useState(item?.daily ?? false);
  const [id, setId] = useState(item?.foodId ?? null), [label, setLabel] = useState(item?.label ?? ""), [grams, setGrams] = useState(inputNum(item?.grams)), [picking, setPicking] = useState(!item), [create, setCreate] = useState(false), [q, setQ] = useState("");
  const found = useMemo(() => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return foods.filter((f) => w.every((x) => f.name.toLowerCase().includes(x))).sort((a, b) => Number(b.own) - Number(a.own) || b.uses - a.uses).slice(0, 30); }, [q, foods]);
  const food = foods.find((f) => f.id === id), g = parseNum(grams);
  const value = (): QuickFood | null => (id && g ? { foodId: id, label: label.trim() || food?.name || "", grams: g, top, daily } : null);
  const choose = (foodId: string, f?: Food) => { setId(foodId); setPicking(false); setCreate(false); if (f?.servingG && (!item || !grams)) setGrams(inputNum(f.servingG)); if (f && !label) setLabel(f.name); };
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
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const v = value(); if (v) save(v); }}>
      <div><p className="mb-1.5 text-sm font-medium">Product</p><button type="button" onClick={() => setPicking(true)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[10px] border border-line-strong px-3 py-2 text-left hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{food?.name ?? "Nieuw product"}</span>{food && <span className="text-sm text-fg-2">{dec(food.protein)} g eiwit per 100 g</span>}</span><span className="shrink-0 text-sm font-medium text-accent-text">Wijzigen</span></button></div>
      <Field label="Naam op de knop">{(i) => <Input id={i} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />}</Field>
      <Field label="Vaste portie" hint={food && g ? `Dat is ${dec(proteinOf(food, g))} g eiwit per keer.` : undefined}>{(i) => <NumberInput id={i} unit="g" value={grams} onFocus={(e) => e.target.select()} onChange={(e) => setGrams(e.target.value)} />}</Field>
      <Switch checked={top} onChange={setTop} label="Bovenaan" hint="Altijd in beeld. Uit betekent onder Meer." />
      <Switch checked={daily} onChange={setDaily} label="Elke dag" hint="Voeg je samen met je andere dagelijkse dingen in één tik toe." />
      <div className="grid grid-cols-[auto_1fr] gap-2"><Button onClick={back}>Terug</Button><Button type="submit" variant="primary" disabled={pending || !id || !g || g <= 0}>Opslaan</Button></div>
      {remove && <div className={cn("grid gap-2", once && "grid-cols-2")}><Button variant="danger" disabled={pending} onClick={remove}><Trash2 />Knop weghalen</Button>{once && <Button disabled={pending || !g || g <= 0} onClick={() => { const v = value(); if (v) once(v); }}><Plus />Alleen nu zo veel</Button>}</div>}
    </form>
  );
}
