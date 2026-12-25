/** Kleine router op het deel na #. GitHub Pages kent geen andere paden, en zo werkt ook de terugknop van Android. */
export type Loc = { path: string; search: string; anchor: string; n: number; scroll: number | null };

const parse = (href: string) => { const u = new URL(href, "http://x"); return { path: u.pathname.replace(/(.)\/$/, "$1"), search: u.search, anchor: u.hash.slice(1) }; };
/** De losse demo draait in een kader dat geen adressen met # en / doorlaat. Daar staat de pagina alleen in de geschiedenis. */
const DEMO = !!import.meta.env.VITE_DEMO;
const current = () => (location.hash.startsWith("#/") ? location.hash.slice(1) : "/");
let loc: Loc = { ...parse(current()), n: 0, scroll: 0 };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getLoc = () => loc;
export const hrefFor = (href: string) => (href.startsWith("/") ? `#${href}` : href);

export function navigate(href: string, o: { replace?: boolean; scroll?: boolean } = {}) {
  if (!href.startsWith("/")) { location.assign(href); return; }
  if (!o.replace) history.replaceState({ ...history.state, y: scrollY }, "");
  history[o.replace ? "replaceState" : "pushState"]({ y: o.scroll === false ? scrollY : 0, to: href }, "", DEMO ? undefined : `#${href}`);
  loc = { ...parse(href), n: loc.n + 1, scroll: o.scroll === false ? null : 0 };
  emit();
}
export function refresh() { loc = { ...loc, n: loc.n + 1, scroll: null }; emit(); }

if (typeof window !== "undefined") {
  history.scrollRestoration = "manual";
  addEventListener("popstate", (e) => {
    // Een sprong binnen de pagina (Naar inhoud) is geen andere pagina.
    if (location.hash && !location.hash.startsWith("#/")) return;
    const st = e.state as { y?: number; to?: string } | null;
    loc = { ...parse(DEMO ? st?.to ?? "/" : current()), n: loc.n + 1, scroll: st?.y ?? 0 };
    emit();
  });
}
