"use client";
import { ArrowUp, Square, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dateFull } from "@/lib/format";
import { acceptAdvice, clearChat, dismissInsight, extendAdvice, stopAdvice } from "@/server/actions/coach";
import { callApi } from "./api";
import { ConfirmButton, Textarea, useAction } from "./client";
import { Button } from "./ui";

export function InsightActions({ id, busy }: { id: string; busy: boolean }) {
  const yes = useAction(acceptAdvice, { success: (d) => `Opgeslagen. Movara vergelijkt het resultaat op ${dateFull(d.evaluateOn)}.` }), no = useAction(dismissInsight, { success: "Twee weken verborgen" });
  return <div className="flex flex-wrap gap-2">{busy ? <p className="text-sm text-fg-2">Je werkt hieraan. Je vindt het bij Adviezen.</p> : <Button size="sm" disabled={yes.pending} onClick={() => yes.run({ id })}>Dit ga ik doen</Button>}<Button size="sm" variant="ghost" disabled={no.pending} onClick={() => no.run({ id })}>Verbergen</Button></div>;
}
export function AdviceActions({ id, open }: { id: string; open: boolean }) {
  const stop = useAction(stopAdvice, { success: "Advies gestopt" }), more = useAction(extendAdvice, { success: "Nog drie weken" });
  return open ? <Button size="sm" disabled={stop.pending} onClick={() => stop.run({ id })}>Stoppen</Button> : <Button size="sm" disabled={more.pending} onClick={() => more.run({ id })}>Nog drie weken volgen</Button>;
}

type Msg = { role: "user" | "assistant"; content: string };
export function Chat({ initial, suggestion }: { initial: Msg[]; suggestion?: string }) {
  const [msgs, setMsgs] = useState(initial), [text, setText] = useState(suggestion ?? ""), [live, setLive] = useState<string | null>(null), [error, setError] = useState<string | null>(null), abort = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null), router = useRouter();
  const clear = useAction(clearChat, { success: "Gesprek gewist", done: () => { setMsgs([]); router.refresh(); } });
  useEffect(() => { if (live !== null) end.current?.scrollIntoView({ block: "end" }); }, [live]);
  useEffect(() => () => abort.current?.abort(), []);
  const send = async () => {
    const q = text.trim(); if (!q || live !== null) return;
    setText(""); setError(null); setLive(""); setMsgs((m) => [...m, { role: "user", content: q }]); const ac = new AbortController(); abort.current = ac;
    let out = "";
    const fail = (m: string | null) => { setError(m); setMsgs((x) => x.slice(0, -1)); setText(q); };
    try {
      const r = await callApi("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: q }), signal: ac.signal });
      if (!r.ok || !r.body) { fail(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "De coach is niet bereikbaar."); return; }
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = "", err: string | null = null;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += value; const lines = buf.split("\n"); buf = lines.pop()!;
        for (const l of lines) { const e = JSON.parse(l) as { t?: string; error?: string; reset?: boolean }; if (e.reset) out = ""; if (e.t) out += e.t; if (e.error) err = e.error; }
        setLive(out);
      }
      if (err) fail(err); else setMsgs((m) => [...m, { role: "assistant", content: out }]);
    } catch { fail(ac.signal.aborted ? null : "De verbinding viel weg. Probeer het opnieuw."); } finally { setLive(null); }
  };
  return (
    <div>
      <div className="space-y-4" aria-live="polite">
        {msgs.map((m, i) => <Bubble key={i} m={m} />)}
        {live !== null && (live ? <Bubble m={{ role: "assistant", content: live }} /> : <p role="status" className="text-fg-2">De coach bekijkt je gegevens</p>)}
        <div ref={end} />
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
      <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <Textarea aria-label="Vraag aan de coach" placeholder="Stel je eigen vraag" rows={2} maxLength={2000} className="min-h-[3.25rem]" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
        {live !== null ? <Button size="icon" className="size-[3.25rem]" aria-label="Stoppen" onClick={() => abort.current?.abort()}><Square /></Button> : <Button type="submit" variant="primary" size="icon" className="size-[3.25rem]" aria-label="Versturen" disabled={!text.trim()}><ArrowUp /></Button>}
      </form>
      {msgs.length > 0 && <ConfirmButton variant="ghost" size="sm" className="mt-2" disabled={live !== null || clear.pending} title="Gesprek wissen?" text="Alle vragen en antwoorden verdwijnen. Je adviezen blijven staan." confirm="Wissen" onConfirm={() => clear.run({})}><Trash2 />Gesprek wissen</ConfirmButton>}
    </div>
  );
}
const Bubble = ({ m }: { m: Msg }) => m.role === "user" ? <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-fg px-4 py-2.5 text-bg">{m.content}</p> : <div className="max-w-prose whitespace-pre-wrap leading-relaxed">{m.content}</div>;
