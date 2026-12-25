"use client";
import { Camera, Plus, Search, Star, Trash2 } from "lucide-react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { dec, inputNum, int, parseNum } from "@/lib/format";
import { recognizePhoto } from "@/server/actions/ai";
import { addEntry, addFreeEntries, addMeal, deleteEntry, saveMeal, toggleFavorite, updateEntry } from "@/server/actions/nutrition";
import type { Entry, Food, Meal } from "@/server/nutrition";
import { Choice, Field, Input, NumberInput, Sheet, shrinkImage, useAction } from "./client";
import { FoodForm } from "./forms/food-form";
import { Button, Rows, Section } from "./ui";

type Props = { date: string; entries: Entry[]; foods: Food[]; meals: Meal[]; kcal: boolean; ai: boolean };
const prot = (n: number) => `${dec(n, n < 10 ? 1 : 0)} g`;

export function FoodDay(p: Props) {
  const q = useSearchParams(), path = usePathname(), router = useRouter(), [open, setOpenState] = useState(q.get("toevoegen") === "1"), [edit, setEdit] = useState<Entry | null>(null), [saving, setSaving] = useState(false);
  const setOpen = (o: boolean) => { setOpenState(o); if (!o && q.get("toevoegen")) { const n = new URLSearchParams(q); n.delete("toevoegen"); router.replace(n.size ? `${path}?${n}` : path, { scroll: false }); } };
  const quick = useMemo(() => p.foods.filter((f) => f.lastGrams).sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.uses - a.uses).slice(0, 6), [p.foods]);
  const add = useAction(addEntry, { success: (d) => `${prot(d.protein)} eiwit toegevoegd` }), meal = useAction(addMeal, { success: "Maaltijd toegevoegd" });
  return (
    <>
      <Button variant="primary" size="lg" className="w-full" onClick={() => setOpen(true)}><Plus />Voeding toevoegen</Button>
      {(quick.length > 0 || p.meals.length > 0) && <Section title="Snel toevoegen" className="mt-6"><div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {p.meals.map((m) => <Chip key={m.id} name={m.name} sub={`${prot(m.protein)} eiwit`} disabled={meal.pending} onClick={() => meal.run({ mealId: m.id, date: p.date })} />)}
        {quick.map((f) => <Chip key={f.id} name={f.name} sub={`${dec(f.lastGrams!, 0)} g, ${prot((f.protein * f.lastGrams!) / 100)}`} disabled={add.pending} onClick={() => add.run({ foodId: f.id, grams: f.lastGrams!, date: p.date })} />)}
      </div></Section>}
      <Section title="Gegeten" action={p.entries.some((e) => e.foodId) ? <Button variant="ghost" size="sm" onClick={() => setSaving(true)}>Bewaar als maaltijd</Button> : undefined}>
        {p.entries.length ? <Rows>{p.entries.map((e) => <button key={e.id} type="button" onClick={() => setEdit(e)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{e.name}</span><span className="text-sm text-fg-2">{[e.grams && `${dec(e.grams, 0)} g`, p.kcal && e.kcal !== null && `${int(e.kcal)} kcal`, e.origin === "photo" && "schatting uit foto"].filter(Boolean).join(", ") || "Losse invoer"}</span></span><span className="figure shrink-0">{prot(e.protein)}</span></button>)}</Rows>
          : <p className="rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-fg-2">Op deze dag staat nog niets.</p>}
      </Section>
      <Sheet open={open} onOpenChange={setOpen} title="Voeding toevoegen"><AddFood {...p} done={() => setOpen(false)} /></Sheet>
      <Sheet open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={edit?.name ?? ""}>{edit && <EditEntry key={edit.id} e={edit} done={() => setEdit(null)} />}</Sheet>
      <Sheet open={saving} onOpenChange={setSaving} title="Bewaar als maaltijd" description="Voeg deze producten later in één tik samen toe."><SaveMeal entries={p.entries.filter((e) => e.foodId)} done={() => setSaving(false)} /></Sheet>
    </>
  );
}
const Chip = ({ name, sub, ...x }: { name: string; sub: string } & React.ComponentProps<"button">) => <button type="button" {...x} className="flex h-14 max-w-48 shrink-0 items-center gap-2 rounded-xl border bg-card pl-3 pr-2 text-left hover:bg-raised disabled:opacity-50"><span className="min-w-0"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-2xs text-fg-2">{sub}</span></span><Plus className="size-4 shrink-0 text-accent-text" /></button>;

function AddFood({ date, foods, kcal, ai, done }: Props & { done: () => void }) {
  const [tab, setTab] = useState<"zoek" | "los" | "foto">("zoek"), [q, setQ] = useState(""), [pick, setPick] = useState<Food | null>(null), [create, setCreate] = useState(false);
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return foods.filter((f) => f.favorite || f.lastUsed).sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.lastUsed ?? "").localeCompare(a.lastUsed ?? "")).slice(0, 25);
    return foods.filter((f) => words.every((w) => f.name.toLowerCase().includes(w))).sort((a, b) => Number(b.name.toLowerCase().startsWith(words[0])) - Number(a.name.toLowerCase().startsWith(words[0])) || b.uses - a.uses).slice(0, 40);
  }, [q, foods]);
  const fav = useAction(toggleFavorite);
  if (pick) return <Amount food={pick} date={date} kcal={kcal} back={() => setPick(null)} done={done} />;
  if (create) return <FoodForm name={q} done={(id) => { setCreate(false); setQ(""); void id; }} cancel={() => setCreate(false)} />;
  return (
    <div className="min-h-[22rem]">
      <Choice label="Manier" className="mb-4" value={tab} onChange={setTab} options={[{ value: "zoek", label: "Product" }, { value: "los", label: "Los eiwit" }, { value: "foto", label: "Foto" }]} />
      {tab === "zoek" && <>
        <div className="relative mb-2"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-fg-3" strokeWidth={1.75} /><Input aria-label="Product zoeken" placeholder="Zoek een product" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" /></div>
        {!q && list.length > 0 && <p className="mb-1 mt-3 text-sm font-medium text-fg-2">Favorieten en recent</p>}
        <ul className="-mx-2">{list.map((f) => <li key={f.id} className="flex items-center rounded-lg hover:bg-raised"><button type="button" onClick={() => setPick(f)} className="min-w-0 flex-1 px-2 py-2 text-left"><span className="block truncate font-medium">{f.name}</span><span className="text-sm text-fg-2">{dec(f.protein)} g eiwit per 100 g</span></button><button type="button" aria-label={`${f.name} als favoriet`} aria-pressed={f.favorite} disabled={fav.pending} onClick={() => fav.run({ foodId: f.id, on: !f.favorite })} className="grid size-11 place-items-center text-fg-3"><Star className={cn("size-5", f.favorite && "fill-accent text-accent")} strokeWidth={1.75} /></button></li>)}</ul>
        {!list.length && <p className="py-6 text-center text-fg-2">{q ? "Geen product gevonden." : "Zoek een product. Wat je gebruikt, staat hier de volgende keer bovenaan."}</p>}
        <Button className="mt-3 w-full" onClick={() => setCreate(true)}><Plus />Eigen product toevoegen</Button>
      </>}
      {tab === "los" && <Loose date={date} kcal={kcal} done={done} />}
      {tab === "foto" && <Photo date={date} ai={ai} kcal={kcal} done={done} />}
    </div>
  );
}

function Amount({ food: f, date, kcal, back, done }: { food: Food; date: string; kcal: boolean; back: () => void; done: () => void }) {
  const [g, setG] = useState(inputNum(f.lastGrams ?? f.servingG ?? 100)), n = parseNum(g), a = useAction(addEntry, { success: (d) => `${prot(d.protein)} eiwit toegevoegd`, done });
  const quick = [...new Set([f.lastGrams, f.servingG, f.servingG && f.servingG * 2, 100].filter((x): x is number => !!x))].slice(0, 4);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n) a.run({ foodId: f.id, date, grams: n }); }}>
      <div><p className="text-lg font-semibold">{f.name}</p><p className="text-sm text-fg-2">{[`${dec(f.protein)} g eiwit`, kcal && f.kcal !== null && `${dec(f.kcal, 0)} kcal`, kcal && f.carbs !== null && `${dec(f.carbs)} g koolhydraten`, kcal && f.fat !== null && `${dec(f.fat)} g vet`].filter(Boolean).join(", ")} per 100 g</p></div>
      <Field label="Hoeveelheid">{(id) => <NumberInput id={id} unit="g" autoFocus value={g} onFocus={(e) => e.target.select()} onChange={(e) => setG(e.target.value)} />}</Field>
      <div className="flex flex-wrap gap-2">{quick.map((x) => <Button key={x} size="sm" onClick={() => setG(inputNum(x))}>{dec(x)} g{x === f.servingG && f.servingLabel ? `, ${f.servingLabel}` : ""}</Button>)}</div>
      <p className="figure text-3xl" aria-live="polite">{n ? dec((f.protein * n) / 100) : "0"}<span className="ml-1 text-base font-normal text-fg-2">g eiwit{kcal && f.kcal !== null && n ? `, ${dec((f.kcal * n) / 100, 0)} kcal` : ""}</span></p>
      <div className="grid grid-cols-[auto_1fr] gap-2"><Button onClick={back}>Terug</Button><Button type="submit" variant="primary" disabled={a.pending || !n || n <= 0}>Toevoegen</Button></div>
    </form>
  );
}

function Loose({ date, kcal, done }: { date: string; kcal: boolean; done: () => void }) {
  const [name, setName] = useState(""), [p, setP] = useState(""), [k, setK] = useState(""), a = useAction(addFreeEntries, { success: "Toegevoegd", done });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const v = parseNum(p); if (v !== null) a.run({ date, origin: "manual", items: [{ name: name.trim() || "Losse invoer", grams: null, protein: v, kcal: parseNum(k) }] }); }}>
      <Field label="Eiwit">{(id) => <NumberInput id={id} unit="g" value={p} onChange={(e) => setP(e.target.value)} />}</Field>
      {kcal && <Field label="Energie, optioneel">{(id) => <NumberInput id={id} unit="kcal" value={k} onChange={(e) => setK(e.target.value)} />}</Field>}
      <Field label="Omschrijving, optioneel">{(id) => <Input id={id} maxLength={120} placeholder="Bijv. uit eten" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || parseNum(p) === null}>Toevoegen</Button>
    </form>
  );
}

type Row = { key: number; name: string; grams: string; protein: string; kcal: string; certain: boolean };
function Photo({ date, ai, kcal, done }: { date: string; ai: boolean; kcal: boolean; done: () => void }) {
  const ref = useRef<HTMLInputElement>(null), [rows, setRows] = useState<Row[] | null>(null), [src, setSrc] = useState<string | null>(null), [error, setError] = useState<string | null>(null);
  const a = useAction(recognizePhoto, { done: (d) => setRows(d.map((x, key) => ({ key, name: x.name, grams: String(x.grams), protein: inputNum(x.protein), kcal: String(x.kcal), certain: x.certain }))) }), save = useAction(addFreeEntries, { success: "Toegevoegd", done });
  if (!ai) return <p className="py-6 text-center text-fg-2">Fotoherkenning is nog niet ingesteld. Voeg op de server een ANTHROPIC_API_KEY toe en laat AI aan staan bij Instellingen.</p>;
  const patch = (k: number, v: Partial<Row>) => setRows((r) => r!.map((x) => (x.key === k ? { ...x, ...v } : x)));
  return (
    <div className="space-y-4">
      <input ref={ref} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Foto van je maaltijd" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setError(null); setRows(null); try { const u = await shrinkImage(f, 1200); setSrc(u); a.run({ dataUrl: u }); } catch { setError("Deze foto kan niet worden gelezen."); } }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- lokale voorvertoning */}
      {src && <img src={src} alt="Je maaltijd" className="max-h-52 w-full rounded-xl object-cover" />}
      <Button className="w-full" disabled={a.pending} onClick={() => ref.current?.click()}><Camera />{a.pending ? "Foto bekijken" : src ? "Andere foto" : "Foto maken of kiezen"}</Button>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      {!rows && <p className="text-sm text-fg-2">De foto gaat eenmalig naar Anthropic voor herkenning en wordt niet in Movara bewaard. Je controleert het resultaat voordat er iets wordt opgeslagen.</p>}
      {rows && <>
        <p className="text-sm text-fg-2">Dit zijn schattingen. Pas aan wat niet klopt; het eiwit rekent mee met het gewicht.</p>
        <ul className="space-y-3">{rows.map((r) => <li key={r.key} className="rounded-xl border p-3"><div className="mb-2 flex gap-2"><Input aria-label="Product" value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} /><Button variant="ghost" size="icon" aria-label={`${r.name} weglaten`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}><Trash2 /></Button></div>
          <div className="grid grid-cols-2 gap-2"><NumberInput aria-label="Gewicht" unit="g" value={r.grams} onChange={(e) => { const o = parseNum(r.grams), n = parseNum(e.target.value), f = o && n ? n / o : null; patch(r.key, { grams: e.target.value, ...(f ? { protein: inputNum(Math.round((parseNum(r.protein) ?? 0) * f * 10) / 10), kcal: String(Math.round((parseNum(r.kcal) ?? 0) * f)) } : {}) }); }} /><NumberInput aria-label="Eiwit" unit="eiwit" className="pr-14" value={r.protein} onChange={(e) => patch(r.key, { protein: e.target.value })} /></div>
          {(!r.certain || kcal) && <p className="mt-1.5 text-2xs text-fg-3">{[kcal && `${r.kcal} kcal`, !r.certain && "Onzeker, controleer goed"].filter(Boolean).join(". ")}</p>}</li>)}</ul>
        <Button variant="primary" className="w-full" disabled={save.pending || !rows.length || rows.some((r) => parseNum(r.protein) === null)} onClick={() => save.run({ date, origin: "photo", items: rows.map((r) => ({ name: r.name, grams: parseNum(r.grams), protein: parseNum(r.protein)!, kcal: parseNum(r.kcal) })) })}>Klopt, {dec(rows.reduce((n, r) => n + (parseNum(r.protein) ?? 0), 0))} g eiwit toevoegen</Button>
      </>}
    </div>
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
