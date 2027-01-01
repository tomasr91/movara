import { DeleteWeight } from "@/components/body-client";
import { BodyChart, BodyGoals, BodyParts } from "@/components/body-parts";
import { Empty, LinkButton, Rows, Section } from "@/components/ui";
import { toBodyAim } from "@/lib/domain/aims";
import { bodyGoals, bodyRows, bodySplit, movingAverage } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { dateRelative, dec } from "@/lib/format";
import type { Ctx } from "@/server/context";
import { goals, weightPoints } from "@/server/queries";

/** Gewicht over het laatste jaar, achter Analyse. Geen component maar een functie: web/app.tsx kent geen async deelcomponenten. */
export async function weightSection(ctx: Ctx) {
  const { today } = ctx, [w, { outcome }] = await Promise.all([weightPoints(ctx.profileId), goals(ctx.profileId)]), aims = bodyGoals(w, outcome), parts = bodyRows(w, today), split = bodySplit(w), avg = movingAverage(w);
  const kg = w.map((p, i) => ({ date: p.date, value: avg[i].value, raw: p.value })).filter((p) => p.date >= addDays(today, -365));
  return (
    <>
      {!w.length ? <Empty title="Nog geen gewicht" text="Je gewicht komt vanzelf binnen via je weegschaal." action={<LinkButton href="/instellingen/integraties">Weegschaal koppelen</LinkButton>} /> : <>
        {aims.length > 0 && <BodyGoals goals={aims} />}
        <BodyChart weight={kg} rows={parts} aim={toBodyAim(outcome)} />
        {parts.length > 0 && <BodyParts rows={parts} split={split} day={dateRelative(w.filter((p) => p.fat !== null || p.lean !== null).at(-1)!.date, today)} />}
        <Section title="Laatste metingen"><Rows>{[...w].reverse().slice(0, 5).map((p) => <div key={p.id} className="flex items-center justify-between py-1 pl-4 pr-2"><span>{dateRelative(p.date, today)}</span><span className="figure flex items-center gap-1">{dec(p.value)} kg<DeleteWeight id={p.id} /></span></div>)}</Rows></Section>
      </>}
    </>
  );
}
