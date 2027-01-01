import { ChevronRight } from "lucide-react";
import type { RunAnalysis } from "@/lib/domain/run-analysis";
import { cn } from "@/lib/cn";
import { clock, dateShort, dec } from "@/lib/format";
import { Sheet } from "./client";
import { Lane } from "./ui";

/** Staafjes zonder as, met de waarden in de tabel achter de tik. */
const Bars = ({ items, label, ends }: { items: { key: string; part: number; color: string }[]; label: string; /** Wat de eerste en de laatste staaf zijn. */ ends: [string, string] }) => (
  <div role="img" aria-label={label}><div className="flex h-9 items-end gap-1">{items.map((b) => <span key={b.key} className="min-w-0 flex-1 rounded-t-[4px]" style={{ height: `${Math.max(8, Math.min(100, b.part * 100))}%`, background: b.color }} />)}</div>
    <div className={cn("mt-1 flex gap-1 text-2xs leading-tight text-fg-2", items.length > 2 && "justify-between")}>{ends.map((e) => <span key={e} className={items.length > 2 ? "" : "flex-1"}>{e}</span>)}</div></div>
);
const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <table className="w-full text-sm"><thead><tr className="border-b text-left text-fg-2">{head.map((h, i) => <th key={h} className={`py-2 font-medium ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r[0]} className="border-b last:border-0">{r.map((c, i) => <td key={i} className={`py-2 ${i ? "figure text-right" : ""}`}>{c}</td>)}</tr>)}</tbody></table>
);
function Tile({ id, title, value, good, note, picture, children }: { id: string; title: string; value: string; /** Groen: dit ging goed. */ good: boolean; note: string; picture: React.ReactNode; children: React.ReactNode }) {
  return (
    <Sheet title={title} trigger={<button type="button" data-testid={`loop-${id}`} className="flex min-w-0 flex-col rounded-2xl border bg-card px-3.5 py-3 text-left hover:bg-raised">
      <span className="flex w-full items-center justify-between text-sm text-fg-2">{title}<ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" /></span>
      <span className={cn("figure mt-0.5 text-xl leading-tight", good && "text-good")}>{value}</span><span className="text-2xs text-fg-2">{note}</span><span className="mt-auto block w-full pt-3">{picture}</span></button>}><div className="space-y-3">{children}</div></Sheet>
  );
}

const RUN = "var(--c-run)", SOFT = "color-mix(in oklab, var(--c-run) 50%, var(--card))";
const HELD = { yes: ["Ja", "ook het eind ging goed"], almost: ["Bijna", "het eind ging iets zwaarder"], no: ["Nee", "het eind ging veel zwaarder"] } as const;
/** Eén loop bewijst nog niets, dus geen "ja". */
const FITTER = { up: ["Lijkt erop", "sneller dan eerst"], same: ["Gelijk", "even snel als eerst"], down: ["Nu niet", "langzamer dan eerst"] } as const;
const percent = (n: number) => `${dec(Math.abs(n) * 100, 0)}%`;

/** Vier vragen over deze loop, elk met een gewoon antwoord en een klein beeld. De uitleg en de cijfers staan achter een tik. */
export function RunInsights({ a }: { a: RunAnalysis }) {
  const { easy, held, fitter, goal } = a, over = easy?.kms.filter((k) => !k.easy) ?? [], calm = (easy?.kms.length ?? 0) - over.length, best = Math.max(held?.first ?? 0, held?.second ?? 0), quick = Math.min(...(fitter?.runs.map((r) => r.pace) ?? [0]));
  return (
    <section aria-label="Wat je hiervan leert" className="grid grid-cols-2 gap-2">
      {easy && <Tile id="rustig" title="Liep je rustig?" value={calm >= easy.kms.length * 0.8 ? "Ja" : easy.pace ? "Deels" : "Nee"} good={calm >= easy.kms.length * 0.8} note={`${calm} van ${easy.kms.length} km rustig`} picture={<div role="img" aria-label={`Per kilometer: ${easy.kms.map((k) => (k.easy ? "rustig" : "te snel")).join(", ")}`} className="flex gap-1">{easy.kms.map((k) => <span key={k.km} className="h-4 min-w-0 flex-1 rounded-[4px]" style={{ background: k.easy ? "var(--good)" : "var(--track)" }} />)}</div>}>
        <p>{easy.pace ? `Rond ${clock(easy.pace)} per kilometer bleef je hartslag onder de ${easy.under}. Dat is nu je rustige tempo.` : `Je hartslag bleef hooguit één kilometer onder de ${easy.under}. Loop een volgende keer langzamer als je rustig wilt lopen.`}</p>
        {easy.pace && over.length > 0 && <p className="text-fg-2">{over.length === 1 ? `In kilometer ${over[0].km} liep je ${clock(over[0].pace)} en kwam je hartslag op ${over[0].hr}.` : `In ${over.length} kilometers kwam je hartslag erboven.`} Die staan grijs in het beeld.</p>}
        <Table head={["Kilometer", "Tempo", "Hartslag"]} rows={easy.kms.map((k) => [k.km, clock(k.pace), k.hr])} /></Tile>}
      {held && <Tile id="volgehouden" title="Hield je het vol?" value={HELD[held.level][0]} good={held.level === "yes"} note={HELD[held.level][1]} picture={<Bars label="Hoe ver je per hartslag kwam, begin en eind" ends={["Begin", "Eind"]} items={[{ key: "1", part: held.first / best, color: SOFT }, { key: "2", part: held.second / best, color: RUN }]} />}>
        <p>{held.level === "yes" ? "Je kwam per hartslag aan het eind ongeveer even ver als aan het begin. Een volgende loop kan dus mogelijk iets langer." : held.level === "almost" ? "Aan het eind kwam je per hartslag iets minder ver. Blijf nog even bij deze duur." : "Aan het eind kwam je per hartslag duidelijk minder ver. Begin langzamer of loop iets korter."}</p>
        <p className="text-fg-2">Warmte, wind en heuvels tellen ook mee. Een verschil tot 5% is normaal.</p>
        <Table head={["Deel", "Meter per hartslag"]} rows={[["Eerste helft", dec(held.first, 2)], ["Tweede helft", dec(held.second, 2)]]} /></Tile>}
      {fitter && <Tile id="fitter" title="Word je fitter?" value={fitter.enough ? FITTER[fitter.level][0] : "Nog te vroeg"} good={fitter.enough && fitter.level === "up"} note={fitter.enough ? FITTER[fitter.level][1] : `pas ${fitter.runs.length} loops`} picture={<Bars label="Hoe snel je loopt bij dezelfde hartslag, hoger is sneller" ends={["Eerder", "Nu"]} items={fitter.runs.map((r, i) => ({ key: r.date, part: 1 - (r.pace / quick - 1) * 2.5, color: i === fitter.runs.length - 1 ? RUN : SOFT }))} />}>
        <p>Dit is je tempo omgerekend naar hartslag {Math.round(fitter.hr)}. Word je fitter, dan loop je bij dezelfde hartslag sneller.</p>
        <p className="text-fg-2">{fitter.enough ? `Je was ${fitter.level === "same" ? "ongeveer even snel als" : `${percent(fitter.change)} ${fitter.level === "up" ? "sneller" : "langzamer"} dan`} in je eerdere loops. Mogelijk speelt het weer of je slaap mee.` : "Vanaf 4 vergelijkbare loops staat hier een conclusie. Tot dan kan het verschil toeval zijn."}</p>
        <Table head={["Loop", "Per kilometer"]} rows={fitter.runs.map((r) => [dateShort(r.date), clock(r.pace)])} /></Tile>}
      <Tile id="doel" title="Genoeg cardio?" value={goal.minutes >= goal.target ? "Ja" : goal.minutes >= goal.target * 0.6 ? "Bijna" : "Nog niet"} good={goal.minutes >= goal.target} note={`${goal.minutes} van ${goal.target} min in 7 dagen`} picture={<Lane value={goal.minutes} target={goal.target} color={RUN} label={`${goal.minutes} van ${goal.target} minuten cardio`} />}>
        <p>Je deed in 7 dagen {goal.minutes} minuten cardio. Je doel is {goal.target} minuten per week.</p>
        {goal.vo2 && <Table head={["VO2 max", ""]} rows={[["Deze loop", dec(goal.vo2)]]} />}
        {goal.vo2 && <p className="text-fg-2">{goal.rough ? "Je horloge schat dit getal. Na een paar loops met goede gps zegt het meer." : "Je horloge schat dit getal, dus let op de lijn over een paar weken."}</p>}</Tile>
    </section>
  );
}
