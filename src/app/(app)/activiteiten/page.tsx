import { Plus } from "lucide-react";
import Link from "next/link";
import { ActivityItem } from "@/components/activity-row";
import { DuplicateReview } from "@/components/duplicate-review";
import { ActivityFilters } from "@/components/filters";
import { ActivityTabs } from "@/components/tabs";
import { button, Empty, LinkButton, PageHeader, Rows } from "@/components/ui";
import { totals } from "@/lib/domain/activity-stats";
import { isDay } from "@/lib/domain/dates";
import { CATEGORIES } from "@/lib/domain/types";
import { duration, km, monthLong } from "@/lib/format";
import { getContext } from "@/server/context";
import { listedActivities } from "@/server/queries";

export const metadata = { title: "Activiteiten" };
const PAGE = 60;
export default async function Activities({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await getContext(), q = await searchParams, all = await listedActivities(ctx.profileId), dups = all.filter((a) => a.duplicateOf), own = all.filter((a) => !a.duplicateOf);
  const types = [...new Map(own.map((a) => [a.typeId, { id: a.typeId, name: a.typeName, category: a.category }])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const rows = own.filter((a) => (!q.sport || (CATEGORIES.includes(q.sport as never) ? a.category === q.sport : a.typeId === q.sport)) && (!q.bron || a.source === q.bron) && (!isDay(q.van) || a.date >= q.van) && (!isDay(q.tot) || a.date <= q.tot));
  const max = Math.max(PAGE, Math.min(5000, Number(q.meer) || PAGE)), shown = rows.slice(0, max), months = new Map<string, typeof shown>();
  for (const a of shown) (months.get(a.date.slice(0, 7)) ?? months.set(a.date.slice(0, 7), []).get(a.date.slice(0, 7))!).push(a);
  const counting = rows.filter((a) => a.countsAsSport), t = totals(counting), next = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1])); next.set("meer", String(max + PAGE));
  return (
    <>
      <PageHeader title="Activiteiten" actions={<LinkButton href="/activiteiten/nieuw"><Plus />Toevoegen</LinkButton>} />
      <ActivityTabs />
      {dups.length > 0 && <DuplicateReview items={dups.map((d) => ({ dup: d, original: own.find((o) => o.id === d.duplicateOf) ?? null }))} today={ctx.today} />}
      {own.length > 0 && <ActivityFilters types={types} sources={[...new Set(own.map((a) => a.source))]} />}
      {!own.length ? <Empty title="Nog geen activiteiten" text="Voeg een activiteit met de hand toe, importeer een GPX- of TCX-bestand of koppel een bron." action={<><LinkButton href="/activiteiten/nieuw" variant="primary">Toevoegen</LinkButton><LinkButton href="/instellingen/integraties">Bron koppelen</LinkButton></>} />
        : !rows.length ? <Empty title="Niets gevonden" text="Geen activiteiten passen bij deze filters." action={<LinkButton href="/activiteiten">Filters wissen</LinkButton>} />
        : <>
          <p className="mb-4 text-fg-2" data-testid="aantal"><span className="figure text-fg">{t.count}</span> sportmomenten, <span className="figure text-fg">{duration(t.seconds)}</span>{t.meters > 0 && <>, <span className="figure text-fg">{km(t.meters)}</span></>}</p>
          <div className="space-y-6">{[...months].map(([m, list]) => <section key={m}><h2 className="mb-2 text-base first-letter:uppercase">{monthLong(`${m}-01`)}</h2><Rows>{list.map((a) => <ActivityItem key={a.id} a={a} today={ctx.today} badge={a.countsAsSport ? undefined : "Dagelijks"} />)}</Rows></section>)}</div>
          {rows.length > max && <div className="mt-6 text-center"><Link href={`/activiteiten?${next}`} scroll={false} className={button({})}>Toon oudere activiteiten</Link></div>}
        </>}
    </>
  );
}
