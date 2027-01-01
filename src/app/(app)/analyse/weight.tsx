import { BodyActions, DeleteWeight } from "@/components/body-client";
import { BodyParts } from "@/components/body-parts";
import { ChartCard, Trend } from "@/components/charts";
import { Empty, Rows, Section } from "@/components/ui";
import { bodyRows, bodySplit, movingAverage } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { dateRelative, dateShort, dec, inputNum } from "@/lib/format";
import type { Ctx } from "@/server/context";
import { weightPoints } from "@/server/queries";

/** Gewicht over het laatste jaar, achter Analyse. Geen component maar een functie: de versie zonder server kent geen async deelcomponenten. */
export async function weightSection(ctx: Ctx) {
  const { today } = ctx, w = await weightPoints(ctx.profileId), parts = bodyRows(w, today), split = bodySplit(w);
  const smooth = (pts: { date: string; value: number }[]) => { const avg = movingAverage(pts); return pts.map((p, i) => ({ date: p.date, value: avg[i].value, raw: p.value })).filter((p) => p.date >= addDays(today, -365)); };
  const table = (pts: ReturnType<typeof smooth>, unit: string) => ({ head: ["Datum", "Meting", "Gemiddeld"], rows: [...pts].reverse().map((p) => [dateShort(p.date), `${dec(p.raw)}${unit}`, `${dec(p.value)}${unit}`]) }), kg = smooth(w);
  return (
    <>
      <BodyActions today={today} weight={inputNum(w.at(-1)?.value)} />
      {!w.length ? <Empty title="Nog geen gewicht" text="Weeg jezelf een paar keer per week, liefst 's ochtends. Movara kijkt naar het gemiddelde, niet naar losse uitschieters." /> : <>
        <ChartCard title="Gewicht" sub="De lijn is het gemiddelde over 7 dagen" value={`${dec(w.at(-1)!.value)} kg`} table={table(kg, " kg")}><Trend data={kg} unit="kg" valueLabel="Gemiddeld" height={200} /></ChartCard>
        {parts.length > 0 && <BodyParts rows={parts} split={split} day={dateRelative(w.filter((p) => p.fat !== null || p.lean !== null).at(-1)!.date, today)} />}
        <Section title="Laatste metingen"><Rows>{[...w].reverse().slice(0, 5).map((p) => <div key={p.id} className="flex items-center justify-between py-1 pl-4 pr-2"><span>{dateRelative(p.date, today)}</span><span className="figure flex items-center gap-1">{dec(p.value)} kg<DeleteWeight id={p.id} /></span></div>)}</Rows></Section>
      </>}
    </>
  );
}
