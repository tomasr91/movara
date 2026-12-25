"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { MUSCLE_IDS, MUSCLE_LABEL } from "@/lib/domain/types";
import { dec, inputNum, parseNum } from "@/lib/format";
import { savePlan } from "@/server/actions/training";
import type { LibraryExercise } from "@/server/queries";
import { Field, Input, NumberInput, Select, useAction } from "./client";
import { ExercisePicker } from "./exercise-picker";
import { Button, Card } from "./ui";

type Row = { key: number; exerciseId: string; sets: string; repMin: string; repMax: string; rir: string; weight: string; rest: string };
type Initial = { id?: string; name: string; weekdays: number[]; exercises: { exerciseId: string; sets: number; repMin: number; repMax: number; targetRir: number | null; targetWeightKg: number | null; restSeconds: number | null }[] };
const DAYS = [["ma", "maandag"], ["di", "dinsdag"], ["wo", "woensdag"], ["do", "donderdag"], ["vr", "vrijdag"], ["za", "zaterdag"], ["zo", "zondag"]];
const RESTS = [30, 45, 60, 90, 120, 150, 180, 240, 300];

export function PlanEditor({ library, initial, defaultRest }: { library: LibraryExercise[]; initial: Initial; defaultRest: number }) {
  const router = useRouter(), [name, setName] = useState(initial.name), [days, setDays] = useState(initial.weekdays), [picker, setPicker] = useState(false), [error, setError] = useState<string | null>(null), [next, setNext] = useState(initial.exercises.length);
  const [rows, setRows] = useState<Row[]>(initial.exercises.map((e, key) => ({ key, exerciseId: e.exerciseId, sets: String(e.sets), repMin: String(e.repMin), repMax: String(e.repMax), rir: e.targetRir === null ? "" : String(e.targetRir), weight: inputNum(e.targetWeightKg), rest: e.restSeconds === null ? "" : String(e.restSeconds) })));
  const save = useAction(savePlan, { success: "Schema opgeslagen", done: () => router.push("/training") }), by = useMemo(() => new Map(library.map((e) => [e.id, e])), [library]);
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...p } : r)));
  const move = (i: number, d: -1 | 1) => { const n = [...rows]; [n[i], n[i + d]] = [n[i + d], n[i]]; setRows(n); };
  const muscles = MUSCLE_IDS.map((m) => ({ m, n: rows.reduce((s, r) => { const e = by.get(r.exerciseId), k = parseNum(r.sets) ?? 0; return s + (e?.primary.includes(m) ? k : e?.secondary.includes(m) ? k / 2 : 0); }, 0) })).filter((x) => x.n > 0);
  const submit = () => {
    const ex = rows.map((r) => ({ exerciseId: r.exerciseId, sets: parseNum(r.sets), repMin: parseNum(r.repMin), repMax: parseNum(r.repMax), targetRir: parseNum(r.rir), targetWeightKg: parseNum(r.weight), restSeconds: parseNum(r.rest) }));
    const bad = ex.find((e) => !Number.isInteger(e.sets) || !Number.isInteger(e.repMin) || !Number.isInteger(e.repMax));
    if (!name.trim()) return setError("Geef je schema een naam.");
    if (bad) return setError(`Vul bij ${by.get(bad.exerciseId)?.name} sets en herhalingen in.`);
    setError(null); save.run({ id: initial.id, name, weekdays: days, exercises: ex as never });
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Card className="space-y-4">
        <Field label="Naam">{(id) => <Input id={id} maxLength={80} placeholder="Bijv. Bovenlichaam" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <fieldset><legend className="mb-1.5 text-sm font-medium">Vaste dagen</legend><div className="grid grid-cols-7 gap-1.5">{DAYS.map(([s, l], i) => { const on = days.includes(i + 1); return <button key={s} type="button" aria-label={l} aria-pressed={on} onClick={() => setDays(on ? days.filter((d) => d !== i + 1) : [...days, i + 1])} className={cn("h-11 rounded-[10px] border text-sm font-medium transition-colors duration-150", on ? "border-fg bg-fg text-bg" : "hover:bg-raised")}>{s}</button>; })}</div></fieldset>
      </Card>
      {rows.map((r, i) => { const e = by.get(r.exerciseId), nm = e?.name ?? "Onbekende oefening"; return (
        <Card key={r.key} className="p-4 sm:p-4">
          <div className="mb-3 flex items-center gap-1"><div className="min-w-0 flex-1"><h2 className="truncate font-semibold">{nm}</h2><p className="truncate text-sm text-fg-2">{e?.primary.map((m) => MUSCLE_LABEL[m]).join(", ")}</p></div>
            <Button variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`${nm} omhoog`} onClick={() => move(i, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon-sm" disabled={i === rows.length - 1} aria-label={`${nm} omlaag`} onClick={() => move(i, 1)}><ArrowDown /></Button><Button variant="ghost" size="icon-sm" aria-label={`${nm} verwijderen`} onClick={() => setRows(rows.filter((_, n) => n !== i))}><Trash2 /></Button></div>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Sets">{(id) => <Input id={id} inputMode="numeric" value={r.sets} onChange={(x) => patch(i, { sets: x.target.value })} />}</Field>
            <Field label="Min. herh.">{(id) => <Input id={id} inputMode="numeric" value={r.repMin} onChange={(x) => patch(i, { repMin: x.target.value })} />}</Field>
            <Field label="Max. herh.">{(id) => <Input id={id} inputMode="numeric" value={r.repMax} onChange={(x) => patch(i, { repMax: x.target.value })} />}</Field>
            <Field label={e?.bodyweight ? "Extra" : "Gewicht"}>{(id) => <NumberInput id={id} unit="kg" className="pr-8" placeholder="Vrij" value={r.weight} onChange={(x) => patch(i, { weight: x.target.value })} />}</Field>
            <Field label="RIR">{(id) => <Select id={id} value={r.rir} onChange={(x) => patch(i, { rir: x.target.value })}><option value="">Vrij</option>{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</Select>}</Field>
            <Field label="Rust">{(id) => <Select id={id} value={r.rest} onChange={(x) => patch(i, { rest: x.target.value })}><option value="">{defaultRest} s</option>{RESTS.map((n) => <option key={n} value={n}>{n} s</option>)}</Select>}</Field>
          </div>
        </Card>); })}
      <Button className="w-full" onClick={() => setPicker(true)}><Plus />Oefening toevoegen</Button>
      <ExercisePicker library={library} open={picker} onOpenChange={setPicker} title="Oefening toevoegen" used={rows.map((r) => r.exerciseId)} onPick={(e) => { setRows([...rows, { key: next, exerciseId: e.id, sets: "3", repMin: e.compound ? "6" : "10", repMax: e.compound ? "10" : "15", rir: "2", weight: "", rest: "" }]); setNext(next + 1); setPicker(false); }} />
      {muscles.length > 0 && <p className="text-sm text-fg-2">Sets per spiergroep: {muscles.map((x) => `${MUSCLE_LABEL[x.m].toLowerCase()} ${dec(x.n)}`).join(", ")}. RIR is het aantal herhalingen dat je nog had gekund.</p>}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={save.pending || !rows.length}>{save.pending ? "Opslaan" : "Schema opslaan"}</Button>
    </form>
  );
}
