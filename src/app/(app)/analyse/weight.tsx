import { DeleteWeight } from "@/components/body-client";
import { BodyChart, BodyGoals, GoalSteps } from "@/components/body-parts";
import { Empty, LinkButton, Rows, Section } from "@/components/ui";
import { bodyGoals, bodyRows, movingAverage } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { dateRelative, dec } from "@/lib/format";
import type { Ctx } from "@/server/context";
import { goals, weightPoints } from "@/server/queries";

/** Gewicht over het laatste jaar, achter Analyse. Geen component maar een functie: web/app.tsx kent geen async deelcomponenten. */
export async function weightSection(ctx: Ctx) {
  const { today } = ctx, [w, { outcome }] = await Promise.all([weightPoints(ctx.profileId), goals(ctx.profileId)]), aims = bodyGoals(w, outcome, today, ctx.tz), parts = bodyRows(w, today), avg = movingAverage(w);
  const kg = w.map((p, i) => ({ date: p.date, value: avg[i].value, raw: p.value })).filter((p) => p.date >= addDays(today, -365));
  return (
    <>
      {!w.length ? <Empty title="Nog geen gewicht" text="Je gewicht komt vanzelf binnen via je weegschaal." action={<LinkButton href="/instellingen/integraties">Weegschaal koppelen</LinkButton>} /> : <>
        {aims.length > 0 && <BodyGoals goals={aims} today={today} />}
        <BodyChart weight={kg} rows={parts} goals={aims} />
        <Section title="Laatste metingen"><Rows>{[...w].reverse().slice(0, 5).map((p) => <div key={p.id} className="flex items-center justify-between py-1 pl-4 pr-2"><span>{dateRelative(p.date, today)}</span><span className="figure flex items-center gap-1">{dec(p.value)} kg<DeleteWeight id={p.id} /></span></div>)}</Rows></Section>
      </>}
    </>
  );
}

/** Alle tussendoelen en je einddoel voor spier en vet, achter Lichaam. */
export async function stepsSection(ctx: Ctx) {
  const [w, { outcome }] = await Promise.all([weightPoints(ctx.profileId), goals(ctx.profileId)]), aims = bodyGoals(w, outcome, ctx.today, ctx.tz);
  return aims.length ? <GoalSteps goals={aims} today={ctx.today} /> : <Empty title="Nog geen doel" text="Kies een doel voor spier of vet. Zodra er een meting is, staan hier de stappen." action={<LinkButton href="/instellingen/doelen">Naar doelen</LinkButton>} />;
}
