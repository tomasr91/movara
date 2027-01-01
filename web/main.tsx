import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui";
import { App } from "./app";
import { claim, openDb } from "@/db";
import { navigate } from "./router";
import { autoSync, restoreCopy } from "./sync";
import app from "$app/app.config";
import "./web.css";
import "$app/theme.css";

declare global { interface Window { movaraInstall?: { prompt: () => Promise<unknown> } } }
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.movaraInstall = e as never; dispatchEvent(new Event("movara-install")); });
// Na een update kan een open venster naar verdwenen bestanden wijzen.
addEventListener("vite:preloadError", (e) => { e.preventDefault(); location.reload(); });
if ("serviceWorker" in navigator && import.meta.env.PROD) addEventListener("load", () => {
  navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" }).then((r) => document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void r.update().catch(() => {}); }), (e) => console.warn("[sw]", e));
});

// Een tik op een melding terwijl de app al open staat.
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => {
  const m = e.data as { open?: string; update?: boolean } | null;
  if (m?.open?.startsWith("#/")) navigate(m.open.slice(1));
  if (m?.update) { e.ports[0]?.postMessage("ok"); renew(); }
});
/** Er is een nieuwe versie. Herlaadt meteen, of zodra je klaar bent met invullen. */
function renew() {
  const busy = () => !!document.querySelector("[data-bezig]") || document.visibilityState === "visible" && (!!document.querySelector("[role=dialog]") || !!document.activeElement?.matches("input, textarea, select"));
  if (!busy()) { location.reload(); return; }
  setTimeout(renew, 2000);
}

const root = createRoot(document.getElementById("root")!);
const Message = ({ title, text, action, run }: { title: string; text: string; action: string; run: () => void }) => <div className="mx-auto max-w-md px-6 py-24 text-center"><h1 className="display text-2xl">{title}</h1><p className="mt-2 text-fg-2">{text}</p><Button variant="primary" className="mt-5" onClick={run}>{action}</Button></div>;

async function start() {
  let stop = () => {};
  try {
    await claim(() => { stop(); root.render(<Message title={`${app.name} staat ergens anders open`} text="Om je gegevens heel te houden werkt er één venster tegelijk." action="Hier verdergaan" run={() => location.reload()} />); });
    if ((await openDb()).fresh) await restoreCopy().catch((e) => console.error("[kopie]", e));
    root.render(<App />);
    stop = autoSync();
    void navigator.storage?.persist?.();
  } catch (e) {
    console.error("[start]", e);
    root.render(<Message title={`${app.name} opent niet`} text="Je browser geeft geen toegang tot opslag, of het laden brak af. Een privévenster werkt niet." action="Probeer opnieuw" run={() => location.reload()} />);
  }
}
void start();
