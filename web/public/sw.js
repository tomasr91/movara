// Installeerbaar en offline. Bevat geen gegevens van de gebruiker. De build vult versie en bestandenlijst in.
const CACHE = "__APP__-__BUILD__", FILES = __FILES__;

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  // Bestanden met een hash in de naam veranderen nooit: neem ze over uit de vorige versie.
  await Promise.all(FILES.map(async (f) => {
    const old = f.startsWith("./assets/") && (await caches.match(f, { ignoreVary: true }));
    if (old) await cache.put(f, old); else await cache.add(new Request(f, { cache: "reload" }));
  }));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const old = (await caches.keys()).filter((k) => k.startsWith("__APP__-") && k !== CACHE);
  for (const k of old) await caches.delete(k);
  await self.clients.claim();
  // Android houdt de app dagen open. Zonder herladen blijft daar de vorige versie draaien. Niet op wachten: het laden wacht zelf op activate.
  if (old.length) for (const c of await self.clients.matchAll({ type: "window" })) void renew(c);
})()));
/** De app herlaadt zelf op een rustig moment. Een versie die dat nog niet kent geeft geen antwoord en wordt hier herladen. Het adres moet anders zijn: alleen een ander deel na # laadt niets opnieuw. */
async function renew(client) {
  const answered = await new Promise((ok) => {
    const ch = new MessageChannel(); ch.port1.onmessage = () => ok(true);
    client.postMessage({ update: true }, [ch.port2]); setTimeout(() => ok(false), 1500);
  });
  for (let i = 0; !answered && i < 3; i++) { try { await client.navigate(`./?v=__BUILD__`); return; } catch { await new Promise((ok) => setTimeout(ok, 1000)); } }
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (url.pathname.startsWith(`${scope.pathname}assets/`)) { e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit ?? fetch(e.request))); return; }
  const key = e.request.mode === "navigate" ? "./index.html" : e.request;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(async () => (await caches.match(key, { ignoreVary: true })) ?? Response.error()));
});
// Een verslag van de privé-repo. De tekst komt versleuteld binnen en staat verder nergens.
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* dan de algemene tekst */ }
  e.waitUntil(self.registration.showNotification(m.title || "Nieuw verslag in Movara", { body: m.body || "Tik om het te lezen.", icon: "./icon-192.png", lang: "nl", tag: m.url || "movara", renotify: true, data: { url: m.url } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Alleen een pagina binnen de app.
  const hash = String(e.notification.data?.url ?? ""), url = new URL(/^#\/[\w/?=&-]*$/.test(hash) ? hash : "#/", self.registration.scope).href;
  e.waitUntil((async () => {
    // De tweede app staat in een map hieronder. Alleen een venster van deze app telt, niet dat van de andere.
    const home = new URL(self.registration.scope).pathname, open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => [home, `${home}index.html`].includes(new URL(c.url).pathname));
    if (!open) { await self.clients.openWindow(url); return; }
    await open.focus();
    open.postMessage({ open: hash });
  })());
});
