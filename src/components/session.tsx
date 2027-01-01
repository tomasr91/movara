import { ArrowDown, ArrowUp, Check, CloudOff, Ellipsis, Flame, Plus, Repeat2, SkipForward, StickyNote, Trash2 } from "lucide-react";
import Link from "~/link";
import { useRouter } from "~/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { dateRelative, dec, inputNum, parseNum } from "@/lib/format";
import { uuidv7 } from "@/lib/uuid";
import { syncWorkout, type SessionPayload } from "@/server/actions/training";
import type { LibraryExercise } from "@/server/queries";
import type { LastTime } from "@/server/training";
import { Field, Input, Sheet, Textarea } from "./client";
import { ExercisePicker } from "./exercise-picker";
import { Button } from "./ui";

type SetState = { id: string; w: string; r: string; rir: number | null; isWarmup: boolean; completed: boolean; notes: string };
type Ex = { id: string; exerciseId: string; replacedExerciseId: string | null; skipped: boolean; notes: string; targetSets: number | null; repMin: number | null; repMax: number | null; targetRir: number | null; targetWeightKg: number | null; restSeconds: number | null; sets: SetState[] };
type State = { id: string; revision: number; notes: string; exercises: Ex[] };
type Props = { initial: State; name: string; activityId: string | null; library: LibraryExercise[]; last: Record<string, LastTime>; today: string };

const store = { get: (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } }, set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* opslag vol of uit */ } }, del: (k: string) => { try { localStorage.removeItem(k); } catch { /* idem */ } } };
const payload = (s: State, client: string): SessionPayload => ({
  id: s.id, client, revision: s.revision, notes: s.notes,
  exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map(({ w, r, ...x }) => ({ ...x, weightKg: Math.min(1000, Math.max(0, parseNum(w) ?? 0)), reps: Math.min(500, Math.max(0, Math.round(parseNum(r) ?? 0))) })) })),
});
/** Slaat wijzigingen meteen apart op en zet ze daarna in de database, zodat er bij sluiten niets verdwijnt. */
function useSession(initial: State) {
  const [s, setS] = useState(initial), [status, setStatus] = useState<"saved" | "saving" | "offline" | "conflict">("saved");
  const ref = useRef(initial), client = useRef(""), dirty = useRef(false), busy = useRef<Promise<boolean> | null>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), key = `movara-sessie-${initial.id}`;
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (busy.current) await busy.current;
    const push = async () => {
      dirty.current = false; setStatus("saving");
      try {
        const r = await syncWorkout(payload(ref.current, client.current));
        if (!r.ok) { dirty.current = true; toast.error(r.error); setStatus("offline"); return false; }
        if (r.data.status === "conflict") { store.del(key); setStatus("conflict"); return false; }
        if (r.data.status === "gone") { store.del(key); setStatus("conflict"); return false; }
        ref.current = { ...ref.current, revision: r.data.revision };
        if (dirty.current) store.set(key, ref.current); else { store.del(key); setStatus("saved"); }
        return true;
      } catch { dirty.current = true; setStatus("offline"); return false; }
    };
    let ok = true;
    // Wat tijdens het versturen verandert, gaat in een volgende ronde mee.
    while (ok && dirty.current) { const run = push(); busy.current = run; ok = await run; busy.current = null; }
    return ok;
  }, [key]);
  const update = useCallback((fn: (s: State) => State) => {
    const n = { ...fn(ref.current), revision: ref.current.revision };
    ref.current = n; dirty.current = true; setS(n); store.set(key, n);
    clearTimeout(timer.current); timer.current = setTimeout(() => void flush(), 700);
  }, [flush, key]);
  useEffect(() => {
    let c = null; try { c = sessionStorage.getItem("movara-client"); } catch { /* geen opslag */ }
    client.current = c ?? uuidv7(); try { sessionStorage.setItem("movara-client", client.current); } catch { /* geen opslag */ }
    const local = store.get(key) as State | null;
    const first = setTimeout(() => { if (local && local.revision >= initial.revision) update(() => local); else if (local) store.del(key); }, 0);
    const retry = () => { if (dirty.current) void flush(); }, iv = setInterval(retry, 10_000), hide = () => { if (document.visibilityState === "hidden") retry(); };
    addEventListener("online", retry); document.addEventListener("visibilitychange", hide);
    return () => { clearTimeout(first); clearInterval(iv); removeEventListener("online", retry); document.removeEventListener("visibilitychange", hide); if (dirty.current) void flush(); };
    // Alleen bij openen: daarna is de lokale stand leidend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { s, update, flush, status };
}

export function SessionView(p: Props) {
  const router = useRouter(), { s, update, flush, status } = useSession(p.initial), by = useMemo(() => new Map(p.library.map((e) => [e.id, e])), [p.library]);
  const [picker, setPicker] = useState<{ replace: string | null } | null>(null), [menu, setMenu] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const live = s.exercises.filter((e) => !e.skipped).flatMap((e) => e.sets).filter((x) => !x.isWarmup);

  const ex = (id: string, fn: (e: Ex) => Ex) => update((x) => ({ ...x, exercises: x.exercises.map((e) => (e.id === id ? fn(e) : e)) }));
  const set = (eid: string, sid: string, v: Partial<SetState>) => ex(eid, (e) => ({ ...e, sets: e.sets.map((x) => (x.id === sid ? { ...x, ...v } : x)) }));
  const toggle = (e: Ex, x: SetState) => {
    if (!x.completed) {
      const r = parseNum(x.r), w = parseNum(x.w || "0");
      if (r === null || r < 1 || !Number.isInteger(r)) return void toast.error("Vul het aantal herhalingen in.");
      if (w === null || w < 0 || (w === 0 && !by.get(e.exerciseId)?.bodyweight)) return void toast.error("Vul het gewicht in.");
    }
    set(e.id, x.id, { completed: !x.completed });
  };
  const blank = (e: Ex | null, warm = false): SetState => { const l = e?.sets.filter((x) => !x.isWarmup).at(-1); return { id: uuidv7(), w: warm && l ? inputNum(Math.round(((parseNum(l.w) ?? 0) * 0.5) / 2.5) * 2.5) : (l?.w ?? ""), r: l?.r ?? "", rir: null, isWarmup: warm, completed: false, notes: "" }; };
  const prefill = (eid: string, n: number, repMin: number | null): SetState[] => { const last = p.last[eid]?.sets ?? []; return Array.from({ length: n }, (_, i) => { const l = last[Math.min(i, last.length - 1)]; return { id: uuidv7(), w: l ? inputNum(l.w) : by.get(eid)?.bodyweight ? "0" : "", r: l ? String(l.r) : String(repMin ?? 8), rir: null, isWarmup: false, completed: false, notes: "" }; }); };
  const pick = (l: LibraryExercise) => {
    const target = picker?.replace;
    if (target) ex(target, (e) => ({ ...e, exerciseId: l.id, replacedExerciseId: e.replacedExerciseId === l.id ? null : (e.replacedExerciseId ?? e.exerciseId), targetWeightKg: null, skipped: false, sets: prefill(l.id, Math.max(1, e.sets.filter((x) => !x.isWarmup).length), e.repMin) }));
    else update((x) => ({ ...x, exercises: [...x.exercises, { id: uuidv7(), exerciseId: l.id, replacedExerciseId: null, skipped: false, notes: "", targetSets: 3, repMin: l.compound ? 6 : 10, repMax: l.compound ? 10 : 15, targetRir: null, targetWeightKg: null, restSeconds: null, sets: prefill(l.id, 3, l.compound ? 6 : 10) }] }));
    setPicker(null); setMenu(null);
  };
  const leave = async () => { setBusy(true); if (await flush()) router.push(p.activityId ? `/activiteiten/${p.activityId}` : "/activiteiten"); else { toast.error("Nog niet opgeslagen. Controleer je verbinding."); setBusy(false); } };
  const m = s.exercises.find((e) => e.id === menu), mi = s.exercises.findIndex((e) => e.id === menu);
  const move = (d: -1 | 1) => update((x) => { const n = [...x.exercises]; [n[mi], n[mi + d]] = [n[mi + d], n[mi]]; return { ...x, exercises: n }; });
  const row = "flex min-h-12 w-full items-center gap-3 rounded-[10px] px-2 text-left font-medium hover:bg-raised disabled:opacity-40 [&_svg]:size-5";

  return (
    <div className="mx-auto max-w-2xl">
      <header className="sticky top-0 z-20 -mx-4 mb-4 border-b bg-bg px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><h1 className="display truncate text-xl leading-tight">{p.name}</h1>
            <p className="flex items-center gap-2 text-sm text-fg-2"><span>{live.filter((x) => x.completed).length} van {live.length} sets</span>{status === "offline" && <span className="inline-flex items-center gap-1 text-warn" role="status"><CloudOff className="size-4" />Bewaard op dit apparaat</span>}</p></div>
          <Button variant="primary" disabled={busy} onClick={leave}>Klaar</Button>
        </div>
      </header>
      {status === "conflict" && <div role="alert" className="mb-4 rounded-2xl border border-line-strong bg-card p-4"><p className="font-medium">Deze training is ergens anders bijgewerkt</p><p className="mb-3 text-fg-2">Laad de laatste stand om verder te gaan.</p><Button onClick={() => location.reload()}>Opnieuw laden</Button></div>}

      <div className="space-y-4">
        {s.exercises.map((e) => { const l = by.get(e.exerciseId), nm = l?.name ?? "Oefening", last = p.last[e.exerciseId], warm = e.sets.filter((x) => x.isWarmup).length; return (
          <section key={e.id} aria-label={nm} className={cn("rounded-2xl border bg-card p-4", e.skipped && "opacity-60")}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1"><h2 className="font-semibold leading-snug">{nm}</h2>
                <p className="text-sm text-fg-2">{[e.repMin && `${e.targetSets ?? e.sets.length} × ${e.repMin}–${e.repMax}`, e.targetRir !== null && `RIR ${e.targetRir}`, e.targetWeightKg && `doel ${dec(e.targetWeightKg, 2)} kg`].filter(Boolean).join(", ")}{e.replacedExerciseId && ` in plaats van ${by.get(e.replacedExerciseId)?.name}`}</p></div>
              {e.skipped ? <Button size="sm" onClick={() => ex(e.id, (x) => ({ ...x, skipped: false }))}>Toch doen</Button> : <Button variant="ghost" size="icon" aria-label={`Opties voor ${nm}`} className="-mr-2 -mt-2" onClick={() => setMenu(e.id)}><Ellipsis /></Button>}
            </div>
            {!e.skipped && <>
              {last && <p className="mt-2 text-sm text-fg-2">Vorige keer, {dateRelative(last.date, p.today).toLowerCase()}: <span className="figure text-fg">{last.sets.map((x) => (x.w ? `${dec(x.w, 2)}×${x.r}` : x.r)).join("  ")}</span></p>}
              <div className="mt-3">
                <div aria-hidden className="mb-1 grid grid-cols-[1.75rem_1fr_1fr_3.75rem_2.75rem] gap-2 text-center text-2xs text-fg-3"><span>Set</span><span>{l?.bodyweight ? "Extra kg" : "Kg"}</span><span>Herh.</span><span>RIR</span><span /></div>
                <ol className="space-y-1.5">{e.sets.map((x, n) => { const label = x.isWarmup ? "Warming-up" : `Set ${n + 1 - warm}`; return (
                  <li key={x.id} className="grid grid-cols-[1.75rem_1fr_1fr_3.75rem_2.75rem] items-center gap-2">
                    <button type="button" aria-label={`${label} verwijderen of wijzigen`} onClick={() => setMenu(`${e.id}:${x.id}`)} className="figure grid h-11 place-items-center rounded-lg text-fg-2 hover:bg-raised">{x.isWarmup ? <Flame className="size-4" /> : n + 1 - e.sets.slice(0, n).filter((y) => y.isWarmup).length}</button>
                    <Input aria-label={`${label}, gewicht`} inputMode="decimal" autoComplete="off" value={x.w} onFocus={(ev) => ev.target.select()} onChange={(ev) => set(e.id, x.id, { w: ev.target.value })} className={cn("figure px-1 text-center", x.completed && "border-transparent bg-raised")} />
                    <Input aria-label={`${label}, herhalingen`} inputMode="numeric" autoComplete="off" value={x.r} onFocus={(ev) => ev.target.select()} onChange={(ev) => set(e.id, x.id, { r: ev.target.value })} className={cn("figure px-1 text-center", x.completed && "border-transparent bg-raised")} />
                    <select aria-label={`${label}, RIR`} value={x.rir ?? ""} onChange={(ev) => set(e.id, x.id, { rir: ev.target.value === "" ? null : Number(ev.target.value) })} className={cn("figure h-11 w-full appearance-none rounded-[10px] border border-line-strong bg-card text-center [text-align-last:center]", x.completed && "border-transparent bg-raised", x.rir === null && "text-fg-3")}><option value="">–</option>{[0, 1, 2, 3, 4, 5].map((r) => <option key={r} value={r}>{r}</option>)}</select>
                    <button type="button" aria-label={`${label} ${x.completed ? "terugzetten" : "afvinken"}`} aria-pressed={x.completed} onClick={() => toggle(e, x)} className={cn("grid size-11 place-items-center rounded-[10px] border transition-colors duration-150", x.completed ? "border-transparent bg-accent text-accent-fg" : "border-line-strong text-fg-3 hover:bg-raised")}><Check className="size-5" strokeWidth={2.25} /></button>
                  </li>); })}</ol>
              </div>
              <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => ex(e.id, (x) => ({ ...x, sets: [...x.sets, blank(x)] }))}><Plus />Set toevoegen</Button>
              {e.notes && <button type="button" onClick={() => setMenu(e.id)} className="mt-1 block text-left text-sm text-fg-2">{e.notes}</button>}
            </>}
          </section>); })}
        {!s.exercises.length && <p className="rounded-2xl border border-dashed border-line-strong px-5 py-10 text-center text-fg-2">Kies je eerste oefening om te beginnen.</p>}
        <Button className="w-full" onClick={() => setPicker({ replace: null })}><Plus />Oefening toevoegen</Button>
        <Field label="Notitie bij deze training">{(id) => <Textarea id={id} maxLength={2000} value={s.notes} onChange={(e) => update((x) => ({ ...x, notes: e.target.value }))} />}</Field>
        <p className="text-center text-sm text-fg-2">Wijzigingen worden meteen opgeslagen en je records worden opnieuw berekend. <Link className="underline underline-offset-4" href={`/activiteiten/${p.activityId}/bewerken`}>Datum of duur wijzigen</Link></p>
      </div>

      <ExercisePicker library={p.library} open={!!picker} onOpenChange={(o) => !o && setPicker(null)} title={picker?.replace ? "Oefening vervangen" : "Oefening toevoegen"} first={picker?.replace ? by.get(s.exercises.find((e) => e.id === picker.replace)?.exerciseId ?? "")?.alternatives : undefined} used={s.exercises.map((e) => e.exerciseId)} onPick={pick} />

      <Sheet open={!!m} onOpenChange={(o) => !o && setMenu(null)} title={by.get(m?.exerciseId ?? "")?.name ?? ""}>
        {m && <><div className="-mx-2">
          <button type="button" className={row} onClick={() => { ex(m.id, (x) => ({ ...x, sets: [blank(x, true), ...x.sets] })); setMenu(null); }}><Flame strokeWidth={1.75} />Warming-up toevoegen</button>
          <button type="button" className={row} disabled={m.sets.some((x) => x.completed)} onClick={() => { setMenu(null); setPicker({ replace: m.id }); }}><Repeat2 strokeWidth={1.75} />Vervangen{m.sets.some((x) => x.completed) && <span className="font-normal text-fg-2">(er staan al sets)</span>}</button>
          <button type="button" className={row} onClick={() => { ex(m.id, (x) => ({ ...x, skipped: true })); setMenu(null); }}><SkipForward strokeWidth={1.75} />Overslaan</button>
          <button type="button" className={row} disabled={mi === 0} onClick={() => move(-1)}><ArrowUp strokeWidth={1.75} />Omhoog</button>
          <button type="button" className={row} disabled={mi === s.exercises.length - 1} onClick={() => move(1)}><ArrowDown strokeWidth={1.75} />Omlaag</button>
          <Link href={`/training/oefeningen/${m.exerciseId}`} className={row}><StickyNote strokeWidth={1.75} />Uitvoering en geschiedenis</Link>
          <button type="button" className={cn(row, "text-bad")} onClick={() => { update((x) => ({ ...x, exercises: x.exercises.filter((e) => e.id !== m.id) })); setMenu(null); }}><Trash2 strokeWidth={1.75} />Verwijderen</button>
        </div><Field label="Notitie" className="mt-3">{(id) => <Textarea id={id} maxLength={500} value={m.notes} onChange={(e) => ex(m.id, (x) => ({ ...x, notes: e.target.value }))} />}</Field></>}
      </Sheet>
      <SetMenu menu={menu} s={s} close={() => setMenu(null)} set={set} remove={(eid, sid) => { ex(eid, (e) => ({ ...e, sets: e.sets.filter((x) => x.id !== sid) })); setMenu(null); }} />
    </div>
  );
}

function SetMenu({ menu, s, close, set, remove }: { menu: string | null; s: State; close: () => void; set: (e: string, x: string, v: Partial<SetState>) => void; remove: (e: string, x: string) => void }) {
  const [eid, sid] = menu?.includes(":") ? menu.split(":") : ["", ""], x = s.exercises.find((e) => e.id === eid)?.sets.find((y) => y.id === sid);
  return (
    <Sheet open={!!x} onOpenChange={(o) => !o && close()} title="Set">
      {x && <div className="space-y-3"><Field label="Notitie">{(id) => <Input id={id} maxLength={300} value={x.notes} onChange={(e) => set(eid, sid, { notes: e.target.value })} />}</Field>
        <Button className="w-full" onClick={() => { set(eid, sid, { isWarmup: !x.isWarmup }); close(); }}><Flame />{x.isWarmup ? "Telt als werkset" : "Is een warming-up"}</Button>
        <Button variant="danger" className="w-full" onClick={() => remove(eid, sid)}><Trash2 />Set verwijderen</Button></div>}
    </Sheet>
  );
}
