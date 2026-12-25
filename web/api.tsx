import { useEffect, useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { POST as chat } from "@/app/api/chat/route";
import { GET as exporteer } from "@/app/api/export/route";
import { GET as foto } from "@/app/api/foto/[id]/route";

/** Dezelfde routes als op de server, maar dan rechtstreeks aangeroepen. */
export async function callApi(path: string, init?: RequestInit): Promise<Response> {
  const req = new Request(new URL(path, location.origin), init), p = new URL(req.url).pathname;
  if (p === "/api/chat") return chat(req);
  if (p === "/api/export") return exporteer(req);
  if (p.startsWith("/api/foto/")) return foto(req, { params: Promise.resolve({ id: p.split("/")[3] }) });
  return new Response(null, { status: 404 });
}
export function saveFile(blob: Blob, name: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
export function ApiDownload({ href, children, ...p }: ComponentProps<"a"> & { href: string }) {
  return <button type="button" className={p.className} onClick={async () => {
    try { const r = await callApi(href); saveFile(await r.blob(), /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "movara"); }
    catch (e) { console.error("[export]", e); toast.error("Exporteren is niet gelukt."); }
  }}>{children}</button>;
}
export function ApiImage({ src, alt, ...p }: ComponentProps<"img"> & { src: string }) {
  const [url, set] = useState<string>();
  useEffect(() => {
    let on = true, u = "";
    void callApi(src).then(async (r) => { if (on && r.ok) set(u = URL.createObjectURL(await r.blob())); });
    return () => { on = false; if (u) URL.revokeObjectURL(u); };
  }, [src]);
  return <img src={url} alt={alt ?? ""} {...p} />;
}
