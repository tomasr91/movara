"use client";
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { importFiles } from "@/server/actions/activities";
import { Button } from "../ui";

/** GPX- en TCX-bestanden inlezen. Bestanden gaan één voor één, zodat grote sets passen. */
export function ImportFiles() {
  const ref = useRef<HTMLInputElement>(null), [busy, setBusy] = useState<string | null>(null), [sum, setSum] = useState<{ added: number; updated: number; unchanged: number; duplicates: number; failed: { name: string; reason: string }[] } | null>(null);
  const pick = async (files: File[]) => {
    const total = { added: 0, updated: 0, unchanged: 0, duplicates: 0, failed: [] as { name: string; reason: string }[] };
    for (const [n, f] of files.entries()) {
      setBusy(`Bestand ${n + 1} van ${files.length}`);
      try {
        const r = await importFiles([{ name: f.name, xml: await f.text() }]);
        if (!r.ok) { total.failed.push({ name: f.name, reason: r.error }); continue; }
        for (const k of ["added", "updated", "unchanged", "duplicates"] as const) total[k] += r.data[k];
        total.failed.push(...r.data.failed);
      } catch { total.failed.push({ name: f.name, reason: "Uploaden is niet gelukt." }); }
    }
    setBusy(null); setSum(total);
  };
  return (
    <div>
      <input ref={ref} type="file" multiple accept=".gpx,.tcx,application/gpx+xml,application/vnd.garmin.tcx+xml,text/xml" className="sr-only" tabIndex={-1} aria-label="GPX- of TCX-bestanden" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void pick(f); }} />
      <Button className="w-full" disabled={!!busy} onClick={() => ref.current?.click()}><FileUp />{busy ?? "GPX- of TCX-bestand kiezen"}</Button>
      {sum && <div role="status" className="mt-3 text-sm text-fg-2">
        <p>{sum.added} toegevoegd{sum.unchanged + sum.updated > 0 && `, ${sum.unchanged + sum.updated} al bekend`}{sum.duplicates > 0 && `, ${sum.duplicates} mogelijk dubbel (te beoordelen bij Activiteiten)`}.</p>
        {sum.failed.map((f) => <p key={f.name} className="text-bad">{f.name}: {f.reason}</p>)}
      </div>}
    </div>
  );
}
