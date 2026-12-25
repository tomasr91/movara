"use client";
import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { MUSCLE_IDS, MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";
import type { LibraryExercise } from "@/server/queries";
import { Input, Select, Sheet } from "./client";

/** Zoeken in de oefeningenbibliotheek. `first` zet alternatieven bovenaan. */
export function ExercisePicker({ library, open, onOpenChange, onPick, title, first = [], used = [] }: { library: LibraryExercise[]; open: boolean; onOpenChange: (o: boolean) => void; onPick: (e: LibraryExercise) => void; title: string; first?: string[]; used?: string[] }) {
  const [q, setQ] = useState(""), [muscle, setMuscle] = useState<MuscleId | "">("");
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = library.filter((e) => (!muscle || e.primary.includes(muscle)) && words.every((w) => `${e.name} ${e.equipment}`.toLowerCase().includes(w)));
    return [...hit].sort((a, b) => Number(first.includes(b.slug)) - Number(first.includes(a.slug)));
  }, [q, muscle, library, first]);
  return (
    <Sheet open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setQ(""); setMuscle(""); } }} title={title}>
      <div className="sticky top-0 z-10 grid grid-cols-[1fr_8.5rem] gap-2 bg-card pb-3">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-fg-3" strokeWidth={1.75} /><Input aria-label="Oefening zoeken" placeholder="Zoeken" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" /></div>
        <Select aria-label="Spiergroep" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleId | "")}><option value="">Alles</option>{MUSCLE_IDS.map((m) => <option key={m} value={m}>{MUSCLE_LABEL[m]}</option>)}</Select>
      </div>
      <ul className="-mx-2 min-h-60">{list.map((e) => (
        <li key={e.id}><button type="button" onClick={() => onPick(e)} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-raised"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{e.name}</span><span className="block truncate text-sm text-fg-2">{first.includes(e.slug) ? "Alternatief, " : ""}{e.primary.map((m) => MUSCLE_LABEL[m]).join(", ")}, {e.equipment.toLowerCase()}</span></span>{used.includes(e.id) && <Check className="size-4 text-fg-3" aria-label="Al toegevoegd" />}</button></li>))}
        {!list.length && <li className="px-2 py-8 text-center text-fg-2">Geen oefening gevonden. Een eigen oefening maak je in de bibliotheek.</li>}
      </ul>
    </Sheet>
  );
}
