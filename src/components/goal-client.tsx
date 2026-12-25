"use client";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/domain/types";
import { clock, inputNum, parseDuration, parseNum } from "@/lib/format";
import { addOutcomeGoal, addRecurringGoal, archiveGoal, updateGoalTarget } from "@/server/actions/settings";
import type { GoalView } from "@/server/goals";
import { Choice, Field, Input, NumberInput, Select, Sheet, useAction } from "./client";
import { Button } from "./ui";

const METRIC = { count: "keer", distance_km: "km", hours: "uur" } as const, PERIOD = { week: "per week", month: "per maand", year: "per jaar" } as const;
const pace = (s: string) => (s.includes(":") ? parseDuration(s) : null);

export function GoalActions({ g }: { g: GoalView }) {
  const run = g.unit === "sec/km", m = g.unit === "m", [open, setOpen] = useState(false), [v, set] = useState(run ? clock(g.targetInput) : inputNum(m ? g.targetInput / 1000 : g.targetInput)), done = () => setOpen(false);
  const up = useAction(updateGoalTarget, { success: "Doel aangepast", done }), del = useAction(archiveGoal, { success: "Doel verwijderd", done }), n = run ? pace(v) : m ? (parseNum(v) ?? 0) * 1000 : parseNum(v);
  return (
    <Sheet open={open} onOpenChange={setOpen} title={g.title} trigger={<Button variant="ghost" size="icon" aria-label={`${g.title} aanpassen`}><Pencil /></Button>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n) up.run({ id: g.id, type: g.type, target: n }); }}>
        <Field label="Doel" hint={run ? "Minuten:seconden per km" : undefined}>{(id) => (run ? <Input id={id} value={v} onChange={(e) => set(e.target.value)} /> : <NumberInput id={id} unit={m ? "km" : g.unit} value={v} onChange={(e) => set(e.target.value)} />)}</Field>
        <div className="grid grid-cols-2 gap-2"><Button variant="danger" disabled={del.pending} onClick={() => del.run({ id: g.id, type: g.type })}><Trash2 />Verwijderen</Button><Button type="submit" variant="primary" disabled={up.pending || !n || n <= 0}>Opslaan</Button></div>
      </form>
    </Sheet>
  );
}

type Kind = "body_weight" | "lift_1rm" | "run_distance" | "run_pace";
export function NewGoal({ exercises }: { exercises: { id: string; name: string; bodyweight: boolean }[] }) {
  const [open, setOpen] = useState(false), [type, setType] = useState<"r" | "o">("r"), [cat, setCat] = useState<Category | "">("strength"), [metric, setMetric] = useState<keyof typeof METRIC>("count"), [period, setPeriod] = useState<keyof typeof PERIOD>("week");
  const [kind, setKind] = useState<Kind>("lift_1rm"), [ex, setEx] = useState(exercises[0]?.id ?? ""), [target, setTarget] = useState(""), [dist, setDist] = useState("5"), [deadline, setDeadline] = useState(""), done = () => { setOpen(false); setTarget(""); };
  const r = useAction(addRecurringGoal, { success: "Doel toegevoegd", done }), o = useAction(addOutcomeGoal, { success: "Doel toegevoegd", done }), bw = exercises.find((e) => e.id === ex)?.bodyweight, n = type === "o" && kind === "run_pace" ? pace(target) : parseNum(target);
  const unit = type === "r" ? METRIC[metric] : { body_weight: "kg", lift_1rm: bw ? "herh." : "kg", run_distance: "km", run_pace: "/km" }[kind];
  return (
    <Sheet open={open} onOpenChange={setOpen} title="Nieuw doel" trigger={<Button variant="primary"><Plus />Doel</Button>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!n) return; if (type === "r") r.run({ category: cat || null, metric, period, target: n }); else o.run({ kind, exerciseId: kind === "lift_1rm" ? ex : null, target: kind === "run_distance" ? n * 1000 : n, distanceM: kind === "run_pace" ? Math.round((parseNum(dist) ?? 0) * 1000) : null, deadline: deadline || null }); }}>
        <Choice label="Soort doel" value={type} onChange={setType} options={[{ value: "r", label: "Volhouden" }, { value: "o", label: "Bereiken" }]} />
        {type === "r" ? <>
          <Field label="Sport">{(id) => <Select id={id} value={cat} onChange={(e) => setCat(e.target.value as Category)}><option value="">Alle sporten</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select>}</Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Eenheid">{(id) => <Select id={id} value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>{Object.entries(METRIC).map(([k, v]) => <option key={k} value={k} disabled={k === "distance_km" && cat === "strength"}>{v}</option>)}</Select>}</Field><Field label="Periode">{(id) => <Select id={id} value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>{Object.entries(PERIOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field></div>
        </> : <>
          <Field label="Wat wil je bereiken?">{(id) => <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="lift_1rm">Sterker in een oefening</option><option value="body_weight">Lichaamsgewicht</option><option value="run_distance">Verder hardlopen</option><option value="run_pace">Sneller hardlopen</option></Select>}</Field>
          {kind === "lift_1rm" && <Field label="Oefening">{(id) => <Select id={id} value={ex} onChange={(e) => setEx(e.target.value)}>{exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>}</Field>}
          {kind === "run_pace" && <Field label="Over minstens">{(id) => <NumberInput id={id} unit="km" value={dist} onChange={(e) => setDist(e.target.value)} />}</Field>}
        </>}
        <Field label={type === "o" && kind === "run_pace" ? "Tempo" : type === "o" && kind === "lift_1rm" ? (bw ? "Herhalingen in één set" : "Geschatte 1RM") : "Doel"}>{(id) => <NumberInput id={id} unit={unit} inputMode={kind === "run_pace" && type === "o" ? "text" : "decimal"} placeholder={kind === "run_pace" && type === "o" ? "5:15" : ""} value={target} onChange={(e) => setTarget(e.target.value)} />}</Field>
        {type === "o" && <Field label="Streefdatum, optioneel">{(id) => <Input id={id} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}</Field>}
        <Button type="submit" variant="primary" className="w-full" disabled={r.pending || o.pending || !n || n <= 0}>Toevoegen</Button>
      </form>
    </Sheet>
  );
}
