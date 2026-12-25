import { SettingsTabs } from "@/components/tabs";
import { Card, PageHeader, Rows, Section } from "@/components/ui";
import { SOURCE_LABEL } from "@/lib/labels";
import { getContext } from "@/server/context";
import { listedActivities } from "@/server/queries";
import { APP_URL } from "./bar";

export const metadata = { title: "Integraties" };
export default async function Integrations() {
  const acts = await listedActivities((await getContext()).profileId);
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Integraties" /><SettingsTabs />
      <Section title="Alleen in de echte app"><Card><p className="text-fg-2">GPX- en TCX-bestanden inlezen, Garmin elke nacht ophalen, en vrije vragen en fotoherkenning met een eigen Anthropic-sleutel. Deze demo maakt nergens verbinding mee. Je stelt het in bij <a className="text-fg underline underline-offset-4" href={APP_URL} target="_blank" rel="noreferrer">de echte app</a>.</p></Card></Section>
      <Section title="Herkomst van de activiteiten"><Rows>{Object.entries(SOURCE_LABEL).map(([k, l]) => ({ l, n: acts.filter((a) => a.source === k).length })).filter((x) => x.n).map((x) => <div key={x.l} className="flex justify-between px-4 py-3"><span>{x.l}</span><span className="figure">{x.n}</span></div>)}</Rows></Section>
    </div>
  );
}
