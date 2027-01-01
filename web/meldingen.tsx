import { APP_ID } from "./app-id";
import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/client";
import { LinkButton } from "@/components/ui";
import { loadContext } from "@/server/context";
import type { github } from "./github";
import { onOpen, repoClient } from "./sync";

/**
 * Meldingen zonder eigen server. Je telefoon maakt een adres en een sleutelpaar en zet die in je privé-repo. Die stuurt er
 * na een nieuwe training een versleuteld verslag naartoe (data-repo/melden.mjs). Er is één toestel tegelijk.
 */
const FILE = "meldingen/toestel.json", ON = `${APP_ID}:meldingen`;
type Gh = ReturnType<typeof github>;
const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const url64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** `byHand` is als je ze zelf aanzet. Alleen dan volgt er een melding dat het werkt. */
async function subscribe(gh: Gh, byHand = false) {
  const reg = await navigator.serviceWorker.ready, pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await crypto.subtle.exportKey("raw", pair.publicKey) }), { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const id = crypto.randomUUID(), keys = { p256dh: url64(sub.getKey("p256dh")!), auth: url64(sub.getKey("auth")!) };
  const body = new TextEncoder().encode(JSON.stringify({ id, nieuw: byHand, tijdzone: (await loadContext(false)).tz, abonnement: { endpoint: sub.endpoint, keys }, sleutel: { kty, crv, x, y, d } }, null, 1));
  if (!(await gh.write(FILE, body, (await gh.read(FILE))?.sha, "Meldingen aangezet"))) throw new Error("De repo veranderde net. Probeer het nog een keer.");
  localStorage.setItem(ON, id);
}
async function turnOff(gh: Gh | null) {
  const mine = localStorage.getItem(ON);
  localStorage.removeItem(ON);
  await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe();
  const f = await gh?.read(FILE);
  // Staan ze intussen op een ander toestel aan, dan blijven ze daar aan.
  if (f && (JSON.parse(new TextDecoder().decode(f.bytes)) as { id?: string }).id === mine) await gh!.remove(FILE, f.sha, "Meldingen uitgezet");
}
/** Een browser kan een adres laten vervallen. Bij het openen meldt dit toestel zich dan vanzelf opnieuw aan. */
onOpen.push(async (gh) => {
  if (!localStorage.getItem(ON) || !can() || Notification.permission !== "granted") return;
  const there = (await gh.list("meldingen")).some((f) => f.name === "toestel.json"), sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!there || !sub) await subscribe(gh);
});

export function PushSwitch() {
  const [on, set] = useState(() => can() && !!localStorage.getItem(ON) && Notification.permission === "granted"), [busy, setBusy] = useState(false), gh = repoClient();
  if (!can()) return <p className="text-fg-2">Deze browser kan geen meldingen tonen. Open Movara als app op je telefoon.</p>;
  if (!gh) return <div className="space-y-3"><p className="text-fg-2">Je privé-repo stuurt de meldingen. Koppel die eerst.</p><LinkButton href="/instellingen/gegevens">Repo koppelen</LinkButton></div>;
  const change = async (v: boolean) => {
    if (busy) return;
    setBusy(true); set(v);
    try {
      if (!v) { await turnOff(gh); toast.success("Meldingen staan uit"); return; }
      if ((await Notification.requestPermission()) !== "granted") { set(false); toast.error("Je telefoon blokkeert meldingen van Movara. Zet ze aan bij de instellingen van de app of van Chrome."); return; }
      await subscribe(gh, true); toast.success("Binnen een paar minuten krijg je een eerste melding");
    } catch (e) { set(!v); toast.error(e instanceof Error && e.name === "Error" ? e.message : "Aanzetten lukte niet. Probeer het later nog eens."); }
    finally { setBusy(false); }
  };
  return <Switch checked={on} onChange={(v) => void change(v)} label="Verslag na een training" hint="Komt soms pas uren later. Ook te lezen op je vergrendelscherm." />;
}
