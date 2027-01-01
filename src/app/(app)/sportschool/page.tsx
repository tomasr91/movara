import { Check, ChevronDown } from "lucide-react";
import { BlockTimer } from "@/components/block-timer";
import { GymTabs } from "@/components/gym-tabs";
import { EasyRide } from "@/components/run-plan";
import { TipLine, TipList } from "@/components/plan";
import { FocusLine } from "@/components/coach";
import { MachineRow } from "@/components/machine-picture";
import { LooseSets } from "@/components/loose-sets";
import { Empty, PageHeader, Rows } from "@/components/ui";
import { analyse } from "@/lib/domain/insights";
import { nextUp } from "@/lib/domain/next-up";
import { lastSets, looseExercises } from "@/lib/domain/loose-sets";
import { gymPlan } from "@/lib/domain/plan";
import { duration } from "@/lib/format";
import { currentFocus } from "@/server/coach";
import { FITNESS } from "@/lib/domain/focus";
import { getContext } from "@/server/context";
import { coachData, exerciseLibrary, looseSets } from "@/server/queries";

export const metadata = { title: "Naar de gym" };
/** Om op te kijken tijdens het trainen: per apparaat wat je doet, en na het rondje eerst je armen en schouders. Er valt hier niets te starten. Een set buiten EGYM kun je wel toevoegen. */
export default async function Gym() {
  const ctx = await getContext(), [d, library, sets, focus] = await Promise.all([coachData(ctx), exerciseLibrary(ctx.profileId), looseSets(ctx.profileId), currentFocus(ctx)]), p = gymPlan(d, analyse(d), looseExercises(sets, ctx.today));
  const next = nextUp(d, ctx.weekGoal);
  // Met een vaste key houdt het blok met losse sets zijn stand als de volgorde na de training omdraait.
  const machines = <div key="apparaten" className="space-y-4"><p data-testid="uitleg" className="text-fg-2">{p.how}</p>
    {p.machines.length ? <Rows>{p.machines.map((m) => <MachineRow key={m.id} m={m} />)}</Rows> : <Empty title="Nog geen apparaten" text="Na een krachttraining met sets staat hier per apparaat wat je kunt aanpassen." />}</div>;
  const loose = <LooseSets key="los" maxReps={d.aims.maxReps} today={ctx.today} phase={p.phase} extras={p.extras} home={p.home} own={p.own} last={lastSets(d.lifts)} library={library} />, tips = p.strength.length > 0 && <TipList key="tips" tips={p.strength} />;
  const later = (
    <details key="later" data-testid="ingeklapt" className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl border bg-card px-4 font-semibold hover:bg-raised [&::-webkit-details-marker]:hidden">Volgende keer<ChevronDown aria-hidden className="size-5 shrink-0 text-fg-3 transition-transform group-open:rotate-180" /></summary>
      <div className="mt-4 space-y-4">{machines}{tips}</div>
    </details>
  );
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/", label: "Home" }} title="Naar de gym" sub={next.key === "gym" ? `Volgende. ${next.reason}.` : undefined} />
      {p.first && <div className="mb-4"><TipLine t={p.first} /></div>}
      <GymTabs
        strength={<div className="space-y-4">{focus && !FITNESS.includes(focus.metric) && <FocusLine t={focus} />}{p.phase === "round" ? [machines, loose, tips] : [loose, p.machines.length > 0 && later]}</div>}
        cardio={<>{focus && FITNESS.includes(focus.metric) && <div className="mb-3"><FocusLine t={focus} /></div>}{p.rode > 0 && <p data-testid="gefietst" className="mb-3 flex items-center gap-2 font-medium text-good"><Check aria-hidden className="size-5" />Vandaag gedaan, {duration(p.rode)}</p>}{p.cardio.map((t) => (t.key === "ride_blocks" ? <BlockTimer key={t.key} tip={t} /> : <EasyRide key={t.key} t={t} />))}</>}
      />
    </div>
  );
}
