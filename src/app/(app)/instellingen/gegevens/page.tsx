import app from "$app/app.config";
import { CloudUpload, Download, FileUp, RefreshCw, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Field, Input } from "@/components/client";
import { Recalculate, Wipe } from "@/components/data-client";
import { DemoButton } from "@/components/demo-button";
import { SettingsTabs } from "@/components/tabs";
import { Advanced, Badge, Button, Card, KeyValues, Section } from "@/components/ui";
import { dayInZone, timeInZone } from "@/lib/domain/dates";
import { dateRelative } from "@/lib/format";
import { getContext } from "@/server/context";
import { ApiDownload, saveFile } from "@/components/api";
import { refresh } from "~/router";
import { connect, disconnect, fullBackup, restore, syncNow, useSync } from "~/sync";

/** Alleen Movara zelf gebruikt de hoofdmap van de repo. */
const FIRST = app.id === "movara";
export const metadata = { title: "Gegevens" };
const CSV = [["activiteiten", "Activiteiten"], ["sets", "Sets"], ...(app.food ? [["voeding", "Voeding"]] : []), ["gewicht", "Gewicht"]];
const msg = (e: unknown) => (e instanceof Error ? e.message : "Dat is niet gelukt.");

function Save({ today, tz }: { today: string; tz: string }) {
  const s = useSync(), [repo, setRepo] = useState(""), [token, setToken] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const run = async (f: () => Promise<unknown>, ok: string) => { setBusy(true); setError(null); try { await f(); toast.success(ok); refresh(); } catch (e) { setError(msg(e)); } finally { setBusy(false); } };
  const at = s.at ? new Date(s.at) : null, problem = error ?? s.error;
  if (s.repo) return (
    <Card className="space-y-4"><div className="flex items-center justify-between gap-3"><p className="min-w-0 truncate font-medium">{s.repo}</p><Badge>{problem ? "Fout" : s.busy ? "Bezig" : "Gekoppeld"}</Badge></div>
      <KeyValues rows={[{ label: "Laatst bewaard", value: at ? `${dateRelative(dayInZone(at, tz), today)}, ${timeInZone(at, tz)}` : "Nog niet" }]} />
      {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
      <p className="text-sm text-fg-2">Bewaren gaat vanzelf bij het openen en na wijzigingen.</p>
      <div className="flex gap-2"><Button variant="primary" className="flex-1" disabled={busy || s.busy} onClick={() => run(syncNow, "Bewaard")}><RefreshCw className={s.busy ? "animate-spin" : ""} />Nu bewaren</Button><Button onClick={() => { disconnect(); toast.success("Ontkoppeld. Je gegevens blijven staan."); }}>Ontkoppelen</Button></div>
    </Card>
  );
  return (
    <Card className="space-y-4"><p className="text-fg-2">Nu staan je gegevens alleen op dit toestel. Koppel een privé-repo op GitHub, dan is er altijd een kopie en kun je Movara ook op een ander toestel openen.</p>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await connect(repo, token); setToken(""); await syncNow(); }, "Gekoppeld en bewaard"); }}>
        <Field label="Repo" hint={FIRST ? "Deel je de repo met iemand anders, zet dan je eigen map erachter, zoals jouwnaam/movara-data/anna." : "Zet je eigen map achter de repo, zoals jouwnaam/movara-data/anna. De map komt er vanzelf."}>{(id) => <Input id={id} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={FIRST ? "jouwnaam/movara-data" : "jouwnaam/movara-data/anna"} value={repo} onChange={(e) => setRepo(e.target.value)} />}</Field>
        <Field label="Sleutel" hint="Blijft op dit toestel. Gaat niet mee in back-ups.">{(id) => <Input id={id} type="password" autoComplete="off" placeholder="github_pat_" value={token} onChange={(e) => setToken(e.target.value)} />}</Field>
        {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || !repo.trim() || !token.trim()}><CloudUpload />{busy ? "Bezig" : "Koppelen"}</Button>
      </form>
      <details className="text-fg-2"><summary className="py-1 font-medium text-fg">Hoe maak ik een sleutel?</summary><ol className="mt-2 list-decimal space-y-1.5 pl-5"><li>Open <a className="text-fg underline underline-offset-4" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">github.com</a> en geef de sleutel een naam en een einddatum.</li><li>Kies bij Repository access voor Only select repositories, en dan alleen je data-repo.</li><li>Zet bij Permissions, Repository permissions, Contents op Read and write.</li><li>Kies Generate token en plak hem hierboven. Deel hem met niemand.</li></ol></details>
    </Card>
  );
}
function BackupFile() {
  const ref = useRef<HTMLInputElement>(null), [busy, set] = useState(false);
  const run = async (f: () => Promise<void>) => { set(true); try { await f(); } catch (e) { toast.error(msg(e)); } finally { set(false); } };
  return (
    <Card className="space-y-4"><p className="text-fg-2">Eén bestand met alles. Terugzetten voegt samen en verwijdert niets.</p>
      <input ref={ref} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Back-upbestand" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(async () => { const r = await restore(await f.text()); toast.success(r.n ? `${r.n} onderdelen teruggezet` : "Alles stond er al"); refresh(); }); }} />
      <div className="grid grid-cols-2 gap-2"><Button disabled={busy} onClick={() => run(async () => saveFile(new Blob([await fullBackup()], { type: "application/json" }), `movara-back-up-${new Date().toLocaleDateString("sv-SE")}.json`))}><Download />Downloaden</Button><Button disabled={busy} onClick={() => ref.current?.click()}><FileUp />Terugzetten</Button></div>
      <div><p className="mb-2 text-sm text-fg-2">Voor een spreadsheet</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{CSV.map(([k, l]) => <ApiDownload key={k} className="h-9 rounded-[10px] border border-line-strong text-sm font-medium" href={`/api/export?soort=${k}`}>{l}</ApiDownload>)}</div></div>
    </Card>
  );
}
function Install() {
  const [can, set] = useState(!!window.movaraInstall);
  useEffect(() => { const f = () => set(true); addEventListener("movara-install", f); return () => removeEventListener("movara-install", f); }, []);
  if (matchMedia("(display-mode: standalone)").matches) return null;
  return <Section title="Op je telefoon"><Card className="space-y-3"><p className="text-fg-2">{can ? "Zet Movara als app op je beginscherm. Hij werkt dan ook zonder internet." : "Kies in Chrome het menu met de drie puntjes en dan App installeren. Op een iPhone: Deel, Zet op beginscherm."}</p>{can && <Button variant="primary" className="w-full" onClick={() => void window.movaraInstall?.prompt()}><Smartphone />App installeren</Button>}</Card></Section>;
}
export default async function Data() {
  const ctx = await getContext();
  return (
    <div className="mx-auto max-w-2xl"><SettingsTabs />
      <Section title="Bewaren in GitHub"><Save today={ctx.today} tz={ctx.tz} /></Section>
      <Install />
      <Advanced>
      <Section title="Back-upbestand"><BackupFile /></Section>
      <Section title="Demo"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">{ctx.isDemo ? "Je bekijkt nu verzonnen gegevens. Ze staan in een apart profiel en komen nooit in je eigen cijfers." : "Bekijk Movara met verzonnen gegevens. Die staan in een apart profiel, los van je eigen cijfers."}</p>{ctx.isDemo ? <DemoButton on={false}>Naar mijn gegevens</DemoButton> : <DemoButton />}</Card></Section>
      <Section title="Onderhoud"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">Bouwt alle persoonlijke records opnieuw op uit je trainingen. Normaal gebeurt dat vanzelf.</p><Recalculate /></Card></Section>
      <Section title="Wissen"><Card className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-fg-2">{ctx.isDemo ? "Verwijdert alleen de demo." : "Verwijdert alles en begint opnieuw, ook in je gekoppelde repo. Oudere versies blijven in de geschiedenis van die repo staan."}</p><Wipe demo={ctx.isDemo} /></Card></Section>
      </Advanced>
    </div>
  );
}
