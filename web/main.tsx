import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui";
import { setDemoMode } from "@/server/actions/settings";
import { App } from "./app";
import { claim, openDb } from "./db";
import { autoSync, restoreCopy } from "./sync";
import "./web.css";

declare global { interface Window { movaraInstall?: { prompt: () => Promise<unknown> } } }
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.movaraInstall = e as never; dispatchEvent(new Event("movara-install")); });
// Na een update kan een open venster naar verdwenen bestanden wijzen.
addEventListener("vite:preloadError", (e) => { e.preventDefault(); location.reload(); });
if ("serviceWorker" in navigator && import.meta.env.PROD && !import.meta.env.VITE_DEMO) addEventListener("load", () => {
  navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" }).then((r) => document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void r.update().catch(() => {}); }), (e) => console.warn("[sw]", e));
});

const root = createRoot(document.getElementById("root")!);
const Message = ({ title, text, action, run }: { title: string; text: string; action: string; run: () => void }) => <div className="mx-auto max-w-md px-6 py-24 text-center"><h1 className="display text-2xl">{title}</h1><p className="mt-2 text-fg-2">{text}</p><Button variant="primary" className="mt-5" onClick={run}>{action}</Button></div>;

async function start() {
  if (import.meta.env.VITE_DEMO) return startDemo();
  let stop = () => {};
  try {
    await claim(() => { stop(); root.render(<Message title="Movara staat ergens anders open" text="Om je gegevens heel te houden werkt er één venster tegelijk." action="Hier verdergaan" run={() => location.reload()} />); });
    if ((await openDb()).fresh) await restoreCopy().catch((e) => console.error("[kopie]", e));
    root.render(<App />);
    stop = autoSync();
    void navigator.storage?.persist?.();
  } catch (e) {
    console.error("[start]", e);
    root.render(<Message title="Movara opent niet" text="Je browser geeft geen toegang tot opslag, of het laden brak af. Een privévenster werkt niet." action="Probeer opnieuw" run={() => location.reload()} />);
  }
}
async function startDemo() {
  try { await openDb(); await setDemoMode({ on: true }); root.render(<App />); }
  catch (e) { console.error("[demo]", e); root.render(<Message title="De demo opent niet" text="Het laden brak af. Controleer je verbinding." action="Probeer opnieuw" run={() => location.reload()} />); }
}
void start();
