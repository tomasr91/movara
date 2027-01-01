import { ChevronRight } from "lucide-react";
import type { RunAnalysis } from "@/lib/domain/run-analysis";
import { clock, dateShort, dec } from "@/lib/format";
import { Sheet } from "./client";
import { Lane } from "./ui";

/** Staafjes zonder as, met de waarden in de tabel achter de tik. */
const Bars = ({ items, label }: { items: { key: string; part: number; color: string }[]; label: string }) => (
  <div role="img" aria-label={label} className="flex h-11 items-end gap-1">{items.map((b) => <span key={b.key} className="min-w-0 max-w-7 flex-1 rounded-t-[4px]" style={{ height: `${Math.max(8, Math.min(100, b.part * 100))}%`, background: b.color }} />)}</div>
);
const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <table className="w-full text-sm"><thead><tr className="border-b text-left text-fg-2">{head.map((h, i) => <th key={h} className={`py-2 font-medium ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r[0]} className="border-b last:border-0">{r.map((c, i) => <td key={i} className={`py-2 ${i ? "figure text-right" : ""}`}>{c}</td>)}</tr>)}</tbody></table>
);
function Tile({ id, title, value, note, picture, children }: { id: string; title: string; value: string; note: string; picture: React.ReactNode; children: React.ReactNode }) {
  return (
    <Sheet title={title} trigger={<button type="button" data-testid={`loop-${id}`} className="flex min-w-0 flex-col rounded-2xl border bg-card px-3.5 py-3 text-left hover:bg-raised">
      <span className="flex w-full items-center justify-between text-sm text-fg-2">{title}<ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" /></span>
      <span className="figure mt-0.5 text-xl leading-tight">{value}</span><span className="text-2xs text-fg-2">{note}</span><span className="mt-auto block w-full pt-3">{picture}</span></button>}><div className="space-y-3">{children}</div></Sheet>
  );
}

const RUN = "var(--c-run)", SOFT = "color-mix(in oklab, var(--c-run) 35%, var(--card))", LOW_HR = 100;
const HELD = { yes: "Ja", almost: "Bijna", no: "Nog niet" }, FITTER = { up: "Sneller", same: "Gelijk", down: "Langzamer" };
const percent = (n: number) => `${dec(Math.abs(n) * 100, 0)}%`;

/** Vier dingen die je van deze loop leert, elk een klein beeld. De uitleg en de cijfers staan achter een tik. */
export function RunInsights({ a, aim }: { a: RunAnalysis; /** Je doel voor de VO2 max. */ aim: number | null }) {
  const { easy, held, fitter, goal } = a, over = easy?.kms.filter((k) => !k.easy) ?? [], top = Math.max(...(easy?.kms.map((k) => k.hr) ?? [0])), best = Math.max(held?.first ?? 0, held?.second ?? 0), quick = Math.min(...(fitter?.runs.map((r) => r.pace) ?? [0]));
  return (
    <section aria-label="Wat je hiervan leert" className="grid grid-cols-2 gap-2">
      {easy && <Tile id="rustig" title="Rustig tempo" value={easy.pace ? clock(easy.pace) : "Te snel"} note={easy.pace ? `per km, hartslag onder ${easy.under}` : `hartslag boven ${easy.under - 1}`} picture={<Bars label="Hartslag per kilometer" items={easy.kms.map((k) => ({ key: String(k.km), part: (k.hr - LOW_HR) / (top - LOW_HR), color: k.easy ? SOFT : RUN }))} />}>
        <p>{easy.pace ? `Rond ${clock(easy.pace)} per kilometer bleef je hartslag onder de ${easy.under}. Dat is nu je rustige tempo.` : `Je hartslag bleef hooguit één kilometer onder de ${easy.under}. Loop een volgende keer langzamer als je rustig wilt lopen.`}</p>
        {easy.pace && over.length > 0 && <p className="text-fg-2">{over.length === 1 ? `In kilometer ${over[0].km} liep je ${clock(over[0].pace)} en kwam je hartslag op ${over[0].hr}.` : `In ${over.length} kilometers kwam je hartslag erboven.`} Die staan donker in het beeld.</p>}
        <Table head={["Kilometer", "Tempo", "Hartslag"]} rows={easy.kms.map((k) => [k.km, clock(k.pace), k.hr])} /></Tile>}
      {held && <Tile id="volgehouden" title="Volgehouden" value={HELD[held.level]} note={Math.abs(held.change) < 0.015 ? "eind gelijk aan begin" : `${percent(held.change)} ${held.change > 0 ? "verder" : "minder ver"} per hartslag`} picture={<Bars label="Afstand per hartslag, eerste en tweede helft" items={[{ key: "1", part: held.first / best, color: SOFT }, { key: "2", part: held.second / best, color: RUN }]} />}>
        <p>{held.level === "yes" ? "Je kwam per hartslag aan het eind ongeveer even ver als aan het begin. Een volgende loop kan dus mogelijk iets langer." : held.level === "almost" ? "Aan het eind kwam je per hartslag iets minder ver. Blijf nog even bij deze duur." : "Aan het eind kwam je per hartslag duidelijk minder ver. Begin langzamer of loop iets korter."}</p>
        <p className="text-fg-2">Warmte, wind en heuvels tellen ook mee. Een verschil tot 5% is normaal.</p>
        <Table head={["Deel", "Meter per hartslag"]} rows={[["Eerste helft", dec(held.first, 2)], ["Tweede helft", dec(held.second, 2)]]} /></Tile>}
      {fitter && <Tile id="fitter" title="Word je fitter?" value={fitter.enough ? FITTER[fitter.level] : "Nog te vroeg"} note={fitter.enough ? "bij dezelfde hartslag" : `${fitter.runs.length} loops vergeleken`} picture={<Bars label={`Tempo bij hartslag ${Math.round(fitter.hr)} per loop, hoger is sneller`} items={fitter.runs.map((r, i) => ({ key: r.date, part: 1 - (r.pace / quick - 1) * 2.5, color: i === fitter.runs.length - 1 ? RUN : SOFT }))} />}>
        <p>Dit is je tempo omgerekend naar hartslag {Math.round(fitter.hr)}. Word je fitter, dan loop je bij dezelfde hartslag sneller.</p>
        <p className="text-fg-2">{fitter.enough ? `Je was ${fitter.level === "same" ? "ongeveer even snel als" : `${percent(fitter.change)} ${fitter.level === "up" ? "sneller" : "langzamer"} dan`} in je eerdere loops. Mogelijk speelt het weer of je slaap mee.` : "Vanaf 4 vergelijkbare loops staat hier een conclusie. Tot dan kan het verschil toeval zijn."}</p>
        <Table head={["Loop", "Per kilometer"]} rows={fitter.runs.map((r) => [dateShort(r.date), clock(r.pace)])} /></Tile>}
      <Tile id="doel" title={goal.vo2 && aim ? "Doel VO2 max" : "Naar je doel"} value={goal.vo2 && aim ? `${dec(goal.vo2)} van ${dec(aim)}` : `${goal.minutes} min`} note={goal.vo2 && aim ? `${goal.minutes} min cardio, streep ${goal.target}` : "cardio in 7 dagen"} picture={<Lane value={goal.minutes} target={goal.target} color={RUN} label={`${goal.minutes} van ${goal.target} minuten cardio`} />}>
        <p>Je deed in 7 dagen {goal.minutes} minuten cardio. Eén rustige loop en één keer korte blokken per week brengen je dichter bij een betere conditie. Samen is dat ongeveer {goal.target} minuten.</p>
        {goal.vo2 && <Table head={["VO2 max", ""]} rows={[["Deze loop", dec(goal.vo2)], ...(aim ? [["Je doel", dec(aim)]] : [])]} />}
        {goal.vo2 && <p className="text-fg-2">{goal.rough ? "Je horloge schat dit getal. Na een paar loops met goede gps zegt het meer." : "Je horloge schat dit getal, dus let op de lijn over een paar weken."}</p>}</Tile>
    </section>
  );
}
