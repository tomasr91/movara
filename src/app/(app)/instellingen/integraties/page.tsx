import { eq } from "drizzle-orm";
import { ImportFiles } from "@/components/forms/import-files";
import { GarminSync } from "@/components/data-client";
import { SettingsTabs } from "@/components/tabs";
import { Badge, Card, KeyValues, PageHeader, Rows, Section } from "@/components/ui";
import { db, schema as s } from "@/db";
import { dayInZone, timeInZone } from "@/lib/domain/dates";
import { dateRelative } from "@/lib/format";
import { SOURCE_LABEL } from "@/lib/labels";
import { getContext } from "@/server/context";
import { garminConfigured } from "@/server/integrations/garmin";
import { listedActivities } from "@/server/queries";

export const metadata = { title: "Integraties" };
export default async function Integrations() {
  const ctx = await getContext(), [src, acts] = await Promise.all([db.select().from(s.activitySources).where(eq(s.activitySources.profileId, ctx.profileId)), listedActivities(ctx.profileId)]), g = src.find((x) => x.kind === "garmin"), on = garminConfigured(), importOn = (process.env.IMPORT_TOKEN?.length ?? 0) >= 16, ext = src.filter((x) => ["apple_health", "health_connect", "api"].includes(x.kind));
  const at = (d: Date | null) => (d ? `${dateRelative(dayInZone(d, ctx.tz), ctx.today)}, ${timeInZone(d, ctx.tz)}` : "Nog niet");
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Integraties" /><SettingsTabs />
      <Section title="Garmin Connect"><Card className="space-y-4"><div className="flex items-center justify-between gap-3"><p className="font-medium">Garmin Personal API</p><Badge>{!on ? "Niet ingesteld" : g?.status === "error" ? "Fout" : g?.lastSyncAt ? "Gekoppeld" : "Klaar voor gebruik"}</Badge></div>
        {on ? <><KeyValues rows={[{ label: "Laatste synchronisatie", value: at(g?.lastSyncAt ?? null) }, ...(g?.lastResult ? [{ label: "Resultaat", value: g.lastResult }] : [])]} />{g?.status === "error" && g.lastError && <p role="alert" className="text-sm text-bad">{g.lastError}</p>}{ctx.isDemo ? <p className="text-sm text-fg-2">Synchroniseren kan alleen buiten de demo.</p> : <GarminSync />}</>
          : <ol className="list-decimal space-y-1.5 pl-5 text-fg-2"><li>Maak in Garmin Connect een persoonlijke sleutel aan op <a className="text-fg underline underline-offset-4" href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer">connect.garmin.com</a>.</li><li>Zet hem op de server als GARMIN_PERSONAL_API_KEY.</li><li>Kom hier terug en kies Synchroniseren. Daarna loopt het elke nacht vanzelf.</li></ol>}</Card></Section>
      <Section title="Apple Health en Health Connect"><Card className="space-y-3"><div className="flex items-center justify-between gap-3"><p className="font-medium">Importadres</p><Badge>{importOn ? "Staat open" : "Niet ingesteld"}</Badge></div>
        <p className="text-fg-2">Apple en Google geven een website geen directe toegang tot deze gegevens. Een app op je telefoon, of de app Opdrachten op een iPhone, kan ze wel naar Movara sturen.</p>
        <KeyValues rows={[{ label: "Adres", value: "/api/import" }, { label: "Methode", value: "POST, met bearer-token" }, ...ext.map((x) => ({ label: SOURCE_LABEL[x.kind], value: at(x.lastSyncAt) }))]} />{!importOn && <p className="text-sm text-fg-2">Kies zelf een wachtwoord van minstens 16 tekens en zet het op de server als IMPORT_TOKEN. De opbouw van het bericht staat in docs/INTEGRATIES.md.</p>}</Card></Section>
      <Section title="Bestanden"><Card className="space-y-3"><p className="text-fg-2">GPX en TCX, met route, splits en hartslag. Hetzelfde bestand twee keer inlezen levert geen dubbele activiteit op.</p>{ctx.isDemo ? <p className="text-sm text-fg-2">Bestanden inlezen kan alleen buiten de demo.</p> : <ImportFiles />}</Card></Section>
      <Section title="Herkomst van je activiteiten"><Rows>{Object.entries(SOURCE_LABEL).map(([k, l]) => ({ l, n: acts.filter((a) => a.source === k).length })).filter((x) => x.n).map((x) => <div key={x.l} className="flex justify-between px-4 py-3"><span>{x.l}</span><span className="figure">{x.n}</span></div>)}{!acts.length && <p className="px-4 py-3 text-fg-2">Nog geen activiteiten.</p>}</Rows><p className="mt-3 text-sm text-fg-3">Komt dezelfde training via twee bronnen binnen, dan telt er één mee en vraagt Movara bij Activiteiten wat je met de andere wilt.</p></Section>
    </div>
  );
}
