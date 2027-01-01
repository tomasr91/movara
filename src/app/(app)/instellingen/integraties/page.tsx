import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field, Input } from "@/components/client";
import { ImportFiles } from "@/components/forms/import-files";
import { SettingsTabs } from "@/components/tabs";
import { Advanced, Badge, Button, Card, KeyValues, Rows, Section } from "@/components/ui";
import { timeInZone } from "@/lib/domain/dates";
import { dateRelative } from "@/lib/format";
import { SOURCE_LABEL } from "@/lib/labels";
import { getContext, type Ctx } from "@/server/context";
import { listedActivities } from "@/server/queries";
import { anthropicKey, setAnthropicKey } from "@/server/keys";
import { PushSwitch } from "~/meldingen";
import { refresh } from "~/router";
import { scaleLink, sharedFolder, sourceState } from "~/sync";

export const metadata = { title: "Koppelingen" };
const link = "text-fg underline underline-offset-4";

function AiKey({ on }: { on: boolean }) {
  const [v, set] = useState("");
  if (on) return <Button onClick={() => { setAnthropicKey(null); toast.success("Sleutel verwijderd"); refresh(); }}>Sleutel verwijderen</Button>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!v.trim().startsWith("sk-ant-")) { toast.error("Een Anthropic-sleutel begint met sk-ant-."); return; } setAnthropicKey(v.trim()); set(""); toast.success("Sleutel bewaard op dit toestel"); refresh(); }}>
      <Field label="Sleutel" hint="Blijft op dit toestel. Gaat niet mee in back-ups en niet naar GitHub.">{(id) => <Input id={id} type="password" autoComplete="off" placeholder="sk-ant-" value={v} onChange={(e) => set(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={!v.trim()}>Bewaren</Button>
    </form>
  );
}

/** De sleutel komt pas bij de tik in het adres, niet in de pagina. */
function LinkScale({ again }: { again: boolean }) {
  return <Button variant={again ? undefined : "primary"} className="w-full" onClick={() => { const to = scaleLink(); if (to) location.href = to; else toast.error("Koppel eerst je privé-repo bij Gegevens."); }}>{again ? "Opnieuw koppelen" : "Koppelen"}</Button>;
}

/** Een bron die de privé-repo ophaalt. De uitleg staat er zolang er nog niets binnenkwam. */
function Source({ title, g, ctx, children, after }: { title: string; g: Awaited<ReturnType<typeof sourceState>>; ctx: Ctx; children: ReactNode; /** Blijft staan als er al gekoppeld is. */ after?: ReactNode }) {
  return (
    <Section title={title}><Card className="space-y-4"><div className="flex items-center justify-between gap-3"><p className="font-medium">Automatisch ophalen</p><Badge>{g?.status === "error" ? "Fout" : g?.lastSyncAt ? "Gekoppeld" : "Niet ingesteld"}</Badge></div>
      {g?.lastSyncAt && g.day && <KeyValues rows={[{ label: "Laatste nieuwe gegevens", value: `${dateRelative(g.day, ctx.today)}, ${timeInZone(g.lastSyncAt, ctx.tz)}` }, ...(g.lastResult ? [{ label: "Resultaat", value: g.lastResult }] : [])]} />}
      {g?.status === "error" && g.lastError && <p role="alert" className="text-sm text-bad">{g.lastError}</p>}
      {!g?.lastSyncAt && children}{after}</Card></Section>
  );
}

export default async function Integrations() {
  const ctx = await getContext(), [acts, g, c, w] = await Promise.all([listedActivities(ctx.profileId), sourceState("garmin"), sourceState("commit"), sourceState("health_connect")]), ai = !!anthropicKey(), secret = (name: string) => <b className="font-medium text-fg">{sharedFolder() ? `${name}_2` : name}</b>;
  return (
    <div className="mx-auto max-w-2xl"><SettingsTabs />
      <Section title="Meldingen"><Card>{ctx.isDemo ? <p className="text-fg-2">Meldingen werken alleen buiten de demo.</p> : <PushSwitch />}</Card></Section>
      <Source title="Garmin Connect" g={g} ctx={ctx}><p className="text-fg-2">Garmin laat een app zonder server niet rechtstreeks ophalen. Je privé-repo kan het wel, en Movara leest het resultaat bij het openen.</p><ol className="list-decimal space-y-1.5 pl-5 text-fg-2"><li>Koppel eerst je privé-repo bij Gegevens.</li><li>Maak in Garmin Connect een persoonlijke sleutel aan op <a className={link} href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer">connect.garmin.com</a>.</li><li>Zet hem in die repo op GitHub bij Settings, Secrets and variables, Actions, als {secret("GARMIN_PERSONAL_API_KEY")}.</li></ol></Source>
      <Source title="COMMIT" g={c} ctx={ctx}><p className="text-fg-2">Je trainingen op de apparaten van je gym, met sets en gewichten. Je privé-repo haalt ze op met je eigen login.</p><ol className="list-decimal space-y-1.5 pl-5 text-fg-2"><li>Koppel eerst je privé-repo bij Gegevens.</li><li>Zet in die repo op GitHub bij Settings, Secrets and variables, Actions twee geheimen: {secret("COMMIT_EMAIL")} en {secret("COMMIT_PASSWORD")}.</li><li>Start daar bij Actions een keer COMMIT ophalen. Daarna gaat het vanzelf.</li></ol><p className="text-sm text-fg-3">Dit is geen officiële koppeling. EGYM, de maker van COMMIT, kan hem laten stoppen.</p></Source>
      <Source title="Weegschaal" g={w} ctx={ctx} after={!ctx.isDemo && <LinkScale again={!!w?.lastSyncAt} />}><p className="text-fg-2">Gewicht, vet, spier, water, bot en verbranding in rust uit Fitdays. Een kleine hulpapp op je telefoon stuurt ze door, en Fitdays blijft gewoon werken.</p><ol className="list-decimal space-y-1.5 pl-5 text-fg-2"><li>Zet in Fitdays bij de instellingen Health Connect aan.</li><li><a className={link} href="./weegschaal.apk" download="movara-weegschaal.apk">Download de hulpapp</a> en open het bestand. Android vraagt of je apps uit Chrome wilt toestaan.</li><li>Tik hieronder op Koppelen en geef de hulpapp toestemming.</li></ol></Source>
      <Advanced>
      <Section title="Bestanden"><Card className="space-y-3"><p className="text-fg-2">GPX en TCX, met route, splits en hartslag. Hetzelfde bestand twee keer inlezen levert geen dubbele activiteit op.</p>{ctx.isDemo ? <p className="text-sm text-fg-2">Bestanden inlezen kan alleen buiten de demo.</p> : <ImportFiles />}</Card></Section>
      <Section title="AI van Anthropic"><Card className="space-y-4"><div className="flex items-center justify-between gap-3"><p className="font-medium">Vrije vragen</p><Badge>{ai ? "Ingesteld" : "Niet ingesteld"}</Badge></div><p className="text-fg-2">Optioneel. Je betaalt per gebruik aan Anthropic. Maak een sleutel aan op <a className={link} href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">platform.claude.com</a> en stel daar een laag maandbedrag in.</p><AiKey on={ai} /></Card></Section>
      <Section title="Herkomst van je activiteiten"><Rows>{Object.entries(SOURCE_LABEL).map(([k, l]) => ({ l, n: acts.filter((a) => a.source === k).length })).filter((x) => x.n).map((x) => <div key={x.l} className="flex justify-between px-4 py-3"><span>{x.l}</span><span className="figure">{x.n}</span></div>)}{!acts.length && <p className="px-4 py-3 text-fg-2">Nog geen activiteiten.</p>}</Rows><p className="mt-3 text-sm text-fg-3">Komt dezelfde training via twee bronnen binnen, dan telt er één mee en vraagt Movara bij Activiteiten wat je met de andere wilt.</p></Section>
      </Advanced>
    </div>
  );
}
