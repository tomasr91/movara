import app from "$app/app.config";
import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { muscleNames, type Aims, type BodyAim, type BodyAimId, type Race } from "@/lib/domain/aims";
import { PROTEIN_PER_KG, proteinFloor, proteinGoal } from "@/lib/domain/body";
import { GOALS, GOAL_LABEL, MUSCLE_IDS, MUSCLE_LABEL, type Goal, type MuscleId } from "@/lib/domain/types";
import { clock, dec, inputNum, parseNum } from "@/lib/format";
import { saveAims, saveBodyGoal, saveEasyHr, saveRace, saveWeekGoal } from "@/server/actions/settings";
import { Choice, Field, NumberInput, Sheet, useAction } from "./client";
import { Button, Rows, Section } from "./ui";

type Own = { mode: "auto" | "manual"; perKg: number | null; manual: number | null };
type Props = { goal: Goal; aims: Aims; easyHr: number | null; protein: { grams: number; top: number }; /** Gemiddelde van de laatste week, van de weegschaal. */ weight: number | null; /** Waar je lichaam nu op staat. */ body: BodyAim; own: Own };
const SAVED = "Doel bijgewerkt", up = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Eén doel: wat het is en waar het op staat. Een tik opent het aanpassen, met wat het stuurt. */
function Row({ label, value, steers, children }: { label: string; value: string; steers: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen} title={label} description={steers} trigger={
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-raised"><span className="min-w-0 flex-1 text-fg-2">{label}</span><span className="text-right font-semibold">{value}</span><ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" /></button>}>
      {children(() => setOpen(false))}
    </Sheet>
  );
}
const Save = ({ off }: { off: boolean }) => <Button type="submit" variant="primary" className="w-full" disabled={off}>Opslaan</Button>;

function Main({ goal, done }: { goal: Goal; done: () => void }) {
  const a = useAction(saveAims, { success: SAVED, done });
  return <div className="space-y-2">{GOALS.map((g) => <button key={g} type="button" aria-pressed={g === goal} disabled={a.pending} onClick={() => a.run({ primaryGoal: g })} className={cn("min-h-12 w-full rounded-[10px] border px-4 text-left font-medium hover:bg-raised", g === goal && "border-accent")}>{GOAL_LABEL[g]}</button>)}</div>;
}
function Focus({ focus, done }: { focus: MuscleId[]; done: () => void }) {
  const [v, set] = useState(focus), a = useAction(saveAims, { success: SAVED, done });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ focusMuscles: v }); }}>
      <div className="flex flex-wrap gap-2">{MUSCLE_IDS.map((m) => { const on = v.includes(m); return <button key={m} type="button" aria-pressed={on} onClick={() => set(on ? v.filter((x) => x !== m) : [...v, m])} className={cn("min-h-11 rounded-[10px] border px-3.5 font-medium", on ? "border-accent bg-accent text-accent-fg" : "hover:bg-raised")}>{MUSCLE_LABEL[m]}</button>; })}</div>
      {!v.length && <p className="text-sm text-fg-2">Zonder keuze is elke spier even belangrijk.</p>}
      <Save off={a.pending} />
    </form>
  );
}
function Times({ label, value, save, done }: { label: string; value: number; save: (n: number) => { strength: number; cardio: number }; done: () => void }) {
  const a = useAction(saveWeekGoal, { success: SAVED, done }), [v, set] = useState(value);
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run(save(v)); }}><Choice label={label} value={v} onChange={set} options={[...new Set([0, 1, 2, 3, 4, 5, value])].map((n) => ({ value: n, label: String(n) }))} /><Save off={a.pending} /></form>;
}
function Amount({ label, unit, value, field, done }: { label: string; unit: string; value: number; field: "weekMinutes" | "maxReps"; done: () => void }) {
  const [v, set] = useState(inputNum(value)), a = useAction(saveAims, { success: SAVED, done }), n = parseNum(v);
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n !== null) a.run({ [field]: n }); }}><Field label={label}>{(id) => <NumberInput id={id} unit={unit} value={v} onChange={(e) => set(e.target.value)} />}</Field><Save off={a.pending || n === null} /></form>;
}
function Body({ id, label, unit, value, now, done }: { id: BodyAimId; label: string; unit: string; value: number | null; now: number | null; done: () => void }) {
  const [v, set] = useState(inputNum(value)), a = useAction(saveBodyGoal, { success: SAVED, done }), n = parseNum(v);
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ id, target: n }); }}><Field label={`Doel voor ${label.toLowerCase()}`} hint={`${now === null ? "" : `Nu ${dec(now)}${unit === "%" ? "%" : ` ${unit}`}. `}Leeg betekent geen doel.`}>{(i) => <NumberInput id={i} unit={unit} value={v} onChange={(e) => set(e.target.value)} />}</Field><Save off={a.pending} /></form>;
}
function RaceForm({ race, done }: { race: Race | null; done: () => void }) {
  const [dist, setDist] = useState(inputNum(race?.km ?? 10)), [speed, setSpeed] = useState(inputNum(race ? Math.round(36000 / race.pace) / 10 : 9)), a = useAction(saveRace, { success: SAVED, done }), km = parseNum(dist), kmh = parseNum(speed);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (km !== null && kmh !== null) a.run({ race: { km, kmh } }); }}>
      <div className="grid grid-cols-2 gap-3"><Field label="Afstand">{(id) => <NumberInput id={id} unit="km" value={dist} onChange={(e) => setDist(e.target.value)} />}</Field><Field label="Snelheid">{(id) => <NumberInput id={id} unit="km/u" value={speed} onChange={(e) => setSpeed(e.target.value)} />}</Field></div>
      {!!km && !!kmh && <p className="text-sm text-fg-2">Dat is {clock(3600 / kmh)} per kilometer, in totaal {clock((km / kmh) * 3600)}.</p>}
      <Save off={a.pending || km === null || kmh === null} />{race && <Button className="w-full" disabled={a.pending} onClick={() => a.run({ race: null })}>Geen loopdoel</Button>}
    </form>
  );
}
function Easy({ value, done }: { value: number | null; done: () => void }) {
  const [v, set] = useState(inputNum(value)), a = useAction(saveEasyHr, { success: SAVED, done }), n = parseNum(v);
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ easyHr: n }); }}><Field label="Rustig onder" hint="Leeg volgt de zones van Garmin.">{(id) => <NumberInput id={id} unit="slagen" value={v} onChange={(e) => set(e.target.value)} />}</Field><Save off={a.pending} /></form>;
}
function Protein({ goal, weight, own, done }: { goal: Goal; weight: number | null; own: Own; done: () => void }) {
  const [mode, setMode] = useState(own.mode), [per, setPer] = useState(inputNum(own.perKg ?? PROTEIN_PER_KG[goal])), [gram, setGram] = useState(inputNum(own.manual)), a = useAction(saveAims, { success: SAVED, done });
  const perKg = parseNum(per), manual = parseNum(gram), r = proteinGoal({ mode: "auto", manualG: null, perKg, goal, weightKg: weight });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ proteinMode: mode, ...(mode === "auto" ? { proteinPerKg: perKg === PROTEIN_PER_KG[goal] ? null : perKg } : { proteinManualG: manual }) }); }}>
      <Choice label="Eiwitdoel" value={mode} onChange={setMode} options={[{ value: "auto", label: "Volgt je gewicht" }, { value: "manual", label: "Zelf kiezen" }]} />
      {mode === "auto" ? <Field label="Gram eiwit per kilo, hooguit" hint={weight ? `${dec(weight)} kg × ${dec(r.fromPerKg)} tot ${dec(r.perKg)} g is ${r.grams} tot ${r.top} g per dag.` : `Er is nog geen gewicht. Tot dan geldt ${r.grams} tot ${r.top} g per dag.`}>{(id) => <NumberInput id={id} unit="g/kg" value={per} onChange={(e) => setPer(e.target.value)} />}</Field>
        : <Field label="Eiwit per dag, hooguit" hint={manual ? `Je dag is goed vanaf ${proteinFloor(manual)} g.` : undefined}>{(id) => <NumberInput id={id} unit="g" value={gram} onChange={(e) => setGram(e.target.value)} />}</Field>}
      <Save off={a.pending || (mode === "auto" ? perKg === null : manual === null)} />
    </form>
  );
}

export function Goals({ goal, aims, easyHr, protein, weight, own, body }: Props) {
  const BODY = ([["weight", "Gewicht", "kg", "Je einddoel. De tussendoelen staan bij Analyse, Lichaam. Het is de bedoeling dat er vet af gaat en je spier blijft."], ["muscle", "Spier", "kg", "Je einddoel. De tussendoelen staan bij Analyse, Lichaam. De tips over kracht letten erop dat er spier bij komt."], ["fat", "Vet", "%", "Je einddoel. De tussendoelen staan bij Analyse, Lichaam. Hier stuurt je hardlopen op: rustig, en steeds iets langer."]] as const).filter(([id]) => id !== "weight" || app.weightAim);
  const times = (n: number) => (n ? `${n} keer` : "Geen doel");
  return (
    <>
      <Rows><Row label="Hoofddoel" value={GOAL_LABEL[goal]} steers={`Stuurt ${app.food ? "je eiwitdoel, " : ""}wat je gewicht mag doen en wat de coach het belangrijkst vindt.`}>{(close) => <Main goal={goal} done={close} />}</Row></Rows>
      <Section title="Lichaam"><Rows>
        {BODY.map(([id, label, unit, steers]) => <Row key={id} label={label} value={aims.body[id] === null ? "Geen doel" : `${dec(aims.body[id])}${unit === "%" ? "%" : ` ${unit}`}`} steers={steers}>{(close) => <Body id={id} label={label} unit={unit} value={aims.body[id]} now={body[id]} done={close} />}</Row>)}
      </Rows></Section>
      <Section title="Kracht"><Rows>
        <Row label="Nadruk" value={aims.focus.length ? up(muscleNames(aims.focus)) : "Alles even belangrijk"} steers="Deze spieren krijgen de meeste sets en staan vooraan in de tips.">{(close) => <Focus focus={aims.focus} done={close} />}</Row>
        <Row label="Kracht per week" value={times(aims.strength)} steers="Stuurt welke knop op Home als volgende staat.">{(close) => <Times label="Kracht per week" value={aims.strength} save={(n) => ({ strength: n, cardio: aims.cardio })} done={close} />}</Row>
        <Row label="Herhalingen per set" value={`Hooguit ${aims.maxReps}`} steers="Een tip vraagt nooit om meer. Kan het zwaarder, dan gaat het gewicht omhoog.">{(close) => <Amount label="Hooguit" unit="keer" value={aims.maxReps} field="maxReps" done={close} />}</Row>
      </Rows></Section>
      <Section title="Conditie"><Rows>
        {(app.start.race || aims.race) && <Row label="Loopdoel" value={aims.race ? `${dec(aims.race.km)} km op ${dec(3600 / aims.race.pace)} km/u` : "Geen doel"} steers="Stuurt wat je loopt: eerst de afstand, daarna kilometers in je doeltempo.">{(close) => <RaceForm race={aims.race} done={close} />}</Row>}
        <Row label="Cardio per week" value={times(aims.cardio)} steers="Telt vanaf 15 minuten op een dag.">{(close) => <Times label="Cardio per week" value={aims.cardio} save={(n) => ({ strength: aims.strength, cardio: n })} done={close} />}</Row>
        <Row label="Minuten cardio per week" value={`${aims.minutes} min`} steers="De lijn in je grafiek bij Conditie.">{(close) => <Amount label="Per week" unit="min" value={aims.minutes} field="weekMinutes" done={close} />}</Row>
        <Row label="Rustig lopen" value={easyHr ? `Onder ${easyHr}` : "Zones van Garmin"} steers="Onder deze hartslag geldt een loop als rustig.">{(close) => <Easy value={easyHr} done={close} />}</Row>
      </Rows></Section>
      {app.food && <Section title="Voeding"><Rows>
        <Row label="Eiwit per dag" value={`${protein.grams} tot ${protein.top} g`} steers="Stuurt de balk op Home en de tips over voeding.">{(close) => <Protein goal={goal} weight={weight} own={own} done={close} />}</Row>
      </Rows></Section>}
    </>
  );
}
