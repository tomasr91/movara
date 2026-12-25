"use client";
import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { MUSCLE_IDS, MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";
import { addExercise } from "@/server/actions/training";
import type { LibraryExercise } from "@/server/queries";
import { Field, Input, Select, Sheet, Switch, useAction } from "./client";
import { Badge, Button, Rows } from "./ui";

export function ExerciseList({ library, counts }: { library: LibraryExercise[]; counts: Record<string, number> }) {
  const [q, setQ] = useState(""), [m, setM] = useState<MuscleId | "">(""), [eq, setEq] = useState("");
  const rows = library.filter((e) => (!m || e.primary.includes(m) || e.secondary.includes(m)) && (!eq || e.equipment === eq) && e.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (m ? Number(b.primary.includes(m)) - Number(a.primary.includes(m)) : 0) || a.name.localeCompare(b.name));
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_11rem_11rem_auto]">
        <div className="relative col-span-2 sm:col-span-1"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-fg-3" strokeWidth={1.75} /><Input aria-label="Oefening zoeken" placeholder="Zoeken" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" /></div>
        <Select aria-label="Spiergroep" value={m} onChange={(e) => setM(e.target.value as MuscleId | "")}><option value="">Alle spieren</option>{MUSCLE_IDS.map((x) => <option key={x} value={x}>{MUSCLE_LABEL[x]}</option>)}</Select>
        <Select aria-label="Materiaal" value={eq} onChange={(e) => setEq(e.target.value)}><option value="">Alle materialen</option>{[...new Set(library.map((e) => e.equipment))].sort().map((x) => <option key={x}>{x}</option>)}</Select>
        <NewExercise />
      </div>
      {rows.length ? <Rows>{rows.map((e) => <Link key={e.id} href={`/training/oefeningen/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span className="min-w-0"><span className="flex items-center gap-2"><span className="truncate font-medium">{e.name}</span>{e.own && <Badge>Eigen</Badge>}</span><span className="block truncate text-sm text-fg-2">{e.primary.map((x) => MUSCLE_LABEL[x]).join(", ")}, {e.equipment.toLowerCase()}</span></span>{counts[e.id] && <span className="figure shrink-0 text-sm font-normal text-fg-2">{counts[e.id]}× gedaan</span>}</Link>)}</Rows>
        : <p className="py-10 text-center text-fg-2">Geen oefening gevonden.</p>}
    </>
  );
}

function NewExercise() {
  const [open, setOpen] = useState(false), router = useRouter(), [name, setName] = useState(""), [equipment, setEq] = useState(""), [bodyweight, setBw] = useState(false), [primary, setP] = useState<MuscleId[]>([]), [secondary, setS] = useState<MuscleId[]>([]);
  const a = useAction(addExercise, { success: "Oefening toegevoegd", done: (d) => { setOpen(false); router.push(`/training/oefeningen/${d.id}`); } });
  const chips = (label: string, v: MuscleId[], set: (x: MuscleId[]) => void) => <fieldset><legend className="mb-1.5 text-sm font-medium">{label}</legend><div className="flex flex-wrap gap-1.5">{MUSCLE_IDS.map((m) => { const on = v.includes(m); return <button key={m} type="button" aria-pressed={on} onClick={() => set(on ? v.filter((x) => x !== m) : [...v, m])} className={cn("h-9 rounded-lg border px-2.5 text-sm font-medium", on ? "border-fg bg-fg text-bg" : "hover:bg-raised")}>{MUSCLE_LABEL[m]}</button>; })}</div></fieldset>;
  return (
    <Sheet open={open} onOpenChange={setOpen} title="Eigen oefening" trigger={<Button className="col-span-2 sm:col-span-1"><Plus />Eigen oefening</Button>}>
      <div className="space-y-4">
        <Field label="Naam">{(id) => <Input id={id} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Materiaal">{(id) => <Input id={id} maxLength={40} placeholder="Bijv. kabel" value={equipment} onChange={(e) => setEq(e.target.value)} />}</Field>
        {chips("Primaire spiergroepen", primary, setP)}{chips("Secundaire spiergroepen", secondary, setS)}
        <Switch label="Met lichaamsgewicht" hint="Gewicht telt dan als extra belasting" checked={bodyweight} onChange={setBw} />
        <Button variant="primary" className="w-full" disabled={a.pending} onClick={() => a.run({ name, equipment, bodyweight, primary, secondary })}>Toevoegen</Button>
      </div>
    </Sheet>
  );
}
