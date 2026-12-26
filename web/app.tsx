import { Component, Fragment, startTransition, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { CloudOff } from "lucide-react";
import { Toaster } from "sonner";
import ErrorPage from "@/app/(app)/error";
import AppLayout from "@/app/(app)/layout";
import Loading from "@/app/(app)/loading";
import NotFound from "@/app/(app)/not-found";
import { LinkButton } from "@/components/ui";
import { cookies } from "./shims/next-headers";
import { NotFoundError, RedirectError } from "./shims/next-navigation";
import { getLoc, navigate, refresh, subscribe, type Loc } from "./router";
import { hasData, useSync } from "./sync";

type Args = { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string>> };
type Page = { default: (a: Args) => ReactNode | Promise<ReactNode>; metadata?: { title?: string }; generateMetadata?: (a: Args) => Promise<{ title?: string }> };

/** De pagina's van de app. Twee daarvan gaan over de server en hebben hier een eigen versie. */
const files: Record<string, () => Promise<unknown>> = { ...import.meta.glob(["../src/app/*/**/page.tsx", "!../src/app/login/**"]), "/(app)/instellingen/gegevens/page.tsx": () => import("./pages/gegevens"), "/(app)/instellingen/integraties/page.tsx": () => import("./pages/integraties") };
const routes = [...new Map(Object.entries(files).map(([f, load]) => {
  const parts = f.replace(/^.*\(app\)/, "").replace(/\/page\.tsx$/, "").split("/").filter(Boolean);
  return [parts.join("/"), { parts, load: load as () => Promise<Page> }] as const;
})).values()].sort((a, b) => a.parts.filter((p) => p.startsWith("[")).length - b.parts.filter((p) => p.startsWith("[")).length);

function match(path: string) {
  const at = path.split("/").filter(Boolean).map(decodeURIComponent);
  for (const r of routes) {
    if (r.parts.length !== at.length) continue;
    const params: Record<string, string> = {};
    if (r.parts.every((p, i) => (p.startsWith("[") ? ((params[p.slice(1, -1)] = at[i]), true) : p === at[i]))) return { load: r.load, params };
  }
  return null;
}
async function render(loc: Loc): Promise<{ title: string; el: ReactNode }> {
  let title = "", body: ReactNode;
  try {
    const m = match(loc.path);
    if (!m) throw new NotFoundError();
    const mod = await m.load(), a: Args = { params: Promise.resolve(m.params), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(loc.search))) };
    body = await mod.default(a); title = mod.metadata?.title ?? (await mod.generateMetadata?.(a))?.title ?? "";
  } catch (e) {
    // Wie intussen al ergens anders is, wordt niet meer doorgestuurd.
    if (e instanceof RedirectError) { if (getLoc() === loc) navigate(e.to, { replace: true }); return { title, el: null }; }
    if (!(e instanceof NotFoundError)) console.error("[pagina]", e);
    body = e instanceof NotFoundError ? <NotFound /> : <ErrorPage error={e as Error} reset={refresh} />;
  }
  const hint = loc.path === "/" && !(await cookies()).get("movara_mode") && (await hasData());
  return { title, el: await AppLayout({ children: <Fragment key={loc.path}>{hint && <BackupHint />}<Boundary>{body}</Boundary></Fragment> }) };
}

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() { return this.state.error ? <ErrorPage error={this.state.error} reset={() => { this.setState({ error: null }); refresh(); }} /> : this.props.children; }
}
function BackupHint() {
  const s = useSync();
  if (s.repo && !s.error) return null;
  return <div className="mb-5 flex items-center gap-3 rounded-2xl border bg-card p-4"><CloudOff className="size-5 shrink-0 text-fg-3" strokeWidth={1.75} /><p className="min-w-0 flex-1 text-sm">{s.error ?? "Je gegevens staan alleen op dit toestel."}</p><LinkButton href="/instellingen/gegevens" size="sm">{s.error ? "Bekijken" : "Bewaren"}</LinkButton></div>;
}

export function App() {
  const loc = useSyncExternalStore(subscribe, getLoc), [view, set] = useState<{ el: ReactNode; loc: Loc } | null>(null), pop = useRef<number | null>(null);
  useEffect(() => {
    let on = true;
    if (loc.scroll !== null) pop.current = loc.scroll;
    void render(loc).then(({ el, title }) => { if (!on || !el) return; document.title = title ? `${title} · Movara` : "Movara"; startTransition(() => set({ el, loc })); }).catch((e) => { console.error("[app]", e); if (on) set({ loc, el: <ErrorPage error={e as Error} reset={refresh} /> }); });
    return () => { on = false; };
  }, [loc]);
  useLayoutEffect(() => {
    if (!view || pop.current === null) return;
    const to = view.loc.anchor && document.getElementById(view.loc.anchor);
    if (to) to.scrollIntoView(); else scrollTo(0, pop.current);
    pop.current = null;
  }, [view]);
  return <>{view?.el ?? <div className="mx-auto max-w-5xl px-4 pt-5"><Loading /></div>}<Toaster position="top-center" toastOptions={{ classNames: { toast: "!rounded-xl !border-line !bg-card !text-fg !font-sans !shadow-[0_4px_20px_rgb(0_0_0/0.14)]" } }} /></>;
}
