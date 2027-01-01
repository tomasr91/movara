import { type ComponentProps } from "react";
import { toast } from "sonner";
import { chat } from "@/server/chat";
import { exporteer } from "@/server/export";

/** De coach en de export praten met de schermen via Request en Response. */
export async function callApi(path: string, init?: RequestInit): Promise<Response> {
  const req = new Request(new URL(path, "http://app"), init), p = new URL(req.url).pathname;
  if (p === "/api/chat") return chat(req);
  if (p === "/api/export") return exporteer(req);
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
