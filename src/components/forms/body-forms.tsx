"use client";
import { useState } from "react";
import { parseNum } from "@/lib/format";
import { saveMeasurements, saveRecovery, saveWeight } from "@/server/actions/body";
import { Field, Input, NumberInput, Scale, useAction } from "../client";
import { Button } from "../ui";

export function WeightForm({ today, initial, done }: { today: string; initial: string; done?: () => void }) {
  const [kg, setKg] = useState(initial), [date, setDate] = useState(today), a = useAction(saveWeight, { success: "Gewicht opgeslagen", done });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ date, kg: parseNum(kg)! }); }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Gewicht">{(id) => <NumberInput id={id} unit="kg" value={kg} onChange={(e) => setKg(e.target.value)} onFocus={(e) => e.target.select()} autoFocus />}</Field>
        <Field label="Datum">{(id) => <Input id={id} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      </div>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || parseNum(kg) === null}>Opslaan</Button>
    </form>
  );
}

const KINDS = [["waist", "Taille"], ["chest", "Borst"], ["arm", "Arm"], ["thigh", "Bovenbeen"]] as const;
export const measurementName = (k: string) => KINDS.find((x) => x[0] === k)?.[1] ?? k;
export function MeasurementForm({ today, extra = [], done }: { today: string; extra?: string[]; done?: () => void }) {
  const [v, set] = useState<Record<string, string>>({}), [date, setDate] = useState(today), [own, setOwn] = useState("");
  const a = useAction(saveMeasurements, { success: "Maten opgeslagen", done });
  const kinds: (readonly [string, string])[] = [...KINDS, ...extra.map((e) => [e, e] as const)];
  const values = [...kinds.map(([k]) => ({ kind: k, cm: parseNum(v[k]) })), { kind: own.trim(), cm: parseNum(v.__own) }].filter((x): x is { kind: string; cm: number } => x.cm !== null && !!x.kind);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ date, values }); }}>
      <div className="grid grid-cols-2 gap-3">
        {kinds.map(([k, l]) => <Field key={k} label={l}>{(id) => <NumberInput id={id} unit="cm" value={v[k] ?? ""} onChange={(e) => set({ ...v, [k]: e.target.value })} />}</Field>)}
        <Field label="Andere maat">{(id) => <Input id={id} placeholder="Bijv. kuit" value={own} onChange={(e) => setOwn(e.target.value)} />}</Field>
        <Field label="Omtrek">{(id) => <NumberInput id={id} unit="cm" value={v.__own ?? ""} onChange={(e) => set({ ...v, __own: e.target.value })} />}</Field>
      </div>
      <Field label="Datum">{(id) => <Input id={id} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || !values.length}>Opslaan</Button>
    </form>
  );
}

type Rec = { fatigue: number | null; soreness: number | null; recovery: number | null; quality: number | null };
export function RecoveryForm({ today, done }: { today: string; done?: () => void }) {
  const [date, setDate] = useState(today), [h, setH] = useState(""), [m, setM] = useState(""), [hr, setHr] = useState(""), [hrv, setHrv] = useState("");
  const [r, set] = useState<Rec>({ fatigue: null, soreness: null, recovery: null, quality: null }), a = useAction(saveRecovery, { success: "Herstel opgeslagen", done });
  const sleepMin = parseNum(h) === null && parseNum(m) === null ? null : Math.round((parseNum(h) ?? 0) * 60 + (parseNum(m) ?? 0)), whole = (s: string) => { const n = parseNum(s); return n === null ? null : Math.round(n); };
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); a.run({ date, sleepMin, ...r, restingHr: whole(hr), hrvMs: whole(hrv) }); }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Slaap">{(id) => <NumberInput id={id} unit="uur" value={h} onChange={(e) => setH(e.target.value)} />}</Field>
        <Field label="en minuten">{(id) => <NumberInput id={id} unit="min" value={m} onChange={(e) => setM(e.target.value)} />}</Field>
      </div>
      <Scale label="Slaapkwaliteit" low="Slecht" high="Uitstekend" value={r.quality} onChange={(quality) => set({ ...r, quality })} />
      <Scale label="Hersteld gevoel" low="Niet hersteld" high="Volledig" value={r.recovery} onChange={(recovery) => set({ ...r, recovery })} />
      <Scale label="Vermoeidheid" low="Fris" high="Uitgeput" value={r.fatigue} onChange={(fatigue) => set({ ...r, fatigue })} />
      <Scale label="Spierpijn" low="Geen" high="Veel" value={r.soreness} onChange={(soreness) => set({ ...r, soreness })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Rusthartslag">{(id) => <NumberInput id={id} unit="bpm" value={hr} onChange={(e) => setHr(e.target.value)} />}</Field>
        <Field label="HRV">{(id) => <NumberInput id={id} unit="ms" value={hrv} onChange={(e) => setHrv(e.target.value)} />}</Field>
      </div>
      <Field label="Datum" hint="Slaap hoort bij de dag waarop je wakker werd.">{(id) => <Input id={id} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending}>Opslaan</Button>
    </form>
  );
}
