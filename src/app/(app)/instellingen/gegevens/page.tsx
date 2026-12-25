import { Download } from "lucide-react";
import { ApiDownload } from "@/components/api";
import { Recalculate, Wipe } from "@/components/data-client";
import { DemoButton } from "@/components/demo-button";
import { SettingsTabs } from "@/components/tabs";
import { button, Card, PageHeader, Section } from "@/components/ui";
import { getContext } from "@/server/context";

export const metadata = { title: "Gegevensbeheer" };
const CSV = [["activiteiten", "Activiteiten"], ["sets", "Sets"], ["voeding", "Voeding"], ["gewicht", "Gewicht"]];
export default async function Data() {
  const ctx = await getContext();
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Gegevens" /><SettingsTabs />
      <Section title="Export"><Card className="space-y-4"><p className="text-fg-2">Het volledige bestand bevat alles wat Movara van je bewaart, zonder de foto&apos;s zelf. CSV opent direct in een spreadsheet.</p><ApiDownload className={button({ variant: "primary" }) + " w-full"} href="/api/export"><Download />Alles als JSON</ApiDownload><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{CSV.map(([k, l]) => <ApiDownload key={k} className={button({ size: "sm" })} href={`/api/export?soort=${k}`}>{l}</ApiDownload>)}</div></Card></Section>
      <Section title="Demo"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">{ctx.isDemo ? "Je bekijkt nu verzonnen gegevens. Ze staan in een apart profiel en komen nooit in je eigen cijfers." : "Bekijk Movara met verzonnen gegevens. Die staan in een apart profiel, los van je eigen cijfers."}</p>{ctx.isDemo ? <DemoButton on={false}>Naar mijn gegevens</DemoButton> : <DemoButton />}</Card></Section>
      <Section title="Onderhoud"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">Bouwt alle persoonlijke records opnieuw op uit je trainingen. Normaal gebeurt dat vanzelf.</p><Recalculate /></Card></Section>
      <Section title="Wissen"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">{ctx.isDemo ? "Verwijdert alleen de demo." : "Verwijdert alles en begint opnieuw. Dit kan niet ongedaan worden gemaakt."}</p><Wipe demo={ctx.isDemo} /></Card></Section>
    </div>
  );
}
