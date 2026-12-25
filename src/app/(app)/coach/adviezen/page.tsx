import { AdviceActions } from "@/components/coach-client";
import { CoachTabs } from "@/components/tabs";
import { Badge, Card, Empty, KeyValues, LinkButton, PageHeader, Section } from "@/components/ui";
import { diffDays } from "@/lib/domain/dates";
import { judge, metric, type Outcome } from "@/lib/domain/insights";
import { dateFull, dec } from "@/lib/format";
import { ensureInsights } from "@/server/coach";
import { getContext } from "@/server/context";
import { coachData, recommendations } from "@/server/queries";

export const metadata = { title: "Adviezen" };
const OUT: Record<Outcome, string> = { improved: "Verbeterd", unchanged: "Onveranderd", worse: "Achteruit", unknown: "Niet te beoordelen" };
export default async function Advice() {
  const ctx = await getContext(); await ensureInsights(ctx);
  const [all, d] = await Promise.all([recommendations(ctx.profileId), coachData(ctx)]), open = all.filter((r) => r.status === "open"), old = all.filter((r) => r.status !== "open");
  const card = (r: (typeof all)[number]) => {
    const m = r.metric ? metric(d, r.metric) : null, ev = r.evaluations.at(-1), u = m?.unit ? ` ${m.unit}` : "", live = r.status === "open", left = diffDays(r.evaluateOn, ctx.today);
    return (
      <Card key={r.id}><div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{r.title}</h3><Badge>{live ? (left > 0 ? `Nog ${left} dagen` : "Vandaag") : r.status === "stopped" ? "Gestopt" : OUT[(ev?.outcome ?? "unknown") as Outcome]}</Badge></div><p className="mt-1 text-fg-2">{r.action}</p>
        <div className="mt-4 border-t pt-3"><KeyValues rows={[{ label: "Gestart", value: dateFull(r.startedOn) }, ...(m ? [{ label: m.label, value: `${r.baseline === null ? "?" : dec(r.baseline, 2)} naar ${live ? (m.value === null ? "?" : dec(m.value, 2)) : ev?.value == null ? "?" : dec(ev.value, 2)}${u}` }] : []), ...(live && m ? [{ label: "Tot nu toe", value: OUT[judge(r.baseline, m)] }] : []), { label: live ? "Beoordeling" : "Beoordeeld", value: live ? dateFull(r.evaluateOn) : ev ? dateFull(ev.evaluatedOn) : "Niet beoordeeld" }]} /></div>
        {!m && <p className="mt-3 text-sm text-fg-2">Bij dit advies hoort geen meetbaar cijfer.</p>}{(live || r.status === "evaluated") && <div className="mt-4"><AdviceActions id={r.id} open={live} /></div>}</Card>);
  };
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Coach" /><CoachTabs />
      {!all.length ? <Empty title="Nog geen adviezen" text="Kies bij een inzicht Dit ga ik doen. Movara onthoudt je beginwaarde en vergelijkt die na drie weken." action={<LinkButton href="/coach">Naar inzichten</LinkButton>} /> : <>{open.length > 0 && <Section title="Loopt nu"><div className="space-y-3">{open.map(card)}</div></Section>}{old.length > 0 && <Section title="Geschiedenis"><div className="space-y-3">{old.map(card)}</div></Section>}<p className="mt-6 text-sm text-fg-3">Een verbetering na een advies bewijst niet dat het advies de oorzaak was. Er verandert meestal meer tegelijk.</p></>}
    </div>
  );
}
