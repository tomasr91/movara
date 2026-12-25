import { Recalculate } from "@/components/data-client";
import { SettingsTabs } from "@/components/tabs";
import { Button, Card, PageHeader, Section } from "@/components/ui";
import { APP_URL } from "./bar";

export const metadata = { title: "Gegevens" };
export default function Data() {
  return (
    <div className="mx-auto max-w-2xl"><PageHeader title="Gegevens" /><SettingsTabs />
      <Section title="Over deze demo"><Card className="space-y-4"><p className="text-fg-2">Alles hier is verzonnen. Je kunt trainingen, voeding en metingen toevoegen en aanpassen, maar na sluiten of vernieuwen begint de demo opnieuw.</p><Button className="w-full" onClick={() => location.reload()}>Demo opnieuw beginnen</Button></Card></Section>
      <Section title="Alleen in de echte app"><Card><p className="text-fg-2">Je gegevens bewaren op je telefoon en in een privé-repo, een back-upbestand maken en exporteren voor een spreadsheet. Dat kan in <a className="text-fg underline underline-offset-4" href={APP_URL} target="_blank" rel="noreferrer">de echte app</a>.</p></Card></Section>
      <Section title="Onderhoud"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">Bouwt alle persoonlijke records opnieuw op uit de trainingen. Normaal gebeurt dat vanzelf.</p><Recalculate /></Card></Section>
    </div>
  );
}
