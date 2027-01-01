import { ArrowUp, Clock3, Pause, PictureInPicture2, Play, RefreshCw, SkipForward, Timer, Volume2, VolumeX, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BLOCK_COLOR, BLOCK_COUNTS, BLOCK_TEXT, blockAt, blockCues, blockPlan, nextText, planLength, type BlockCount, type Cue } from "@/lib/domain/blocks";
import { clock } from "@/lib/format";
import { Choice, Sheet } from "./client";
import type { SportTip } from "@/lib/domain/sport-tip";
import { Explain, Facts, Timeline } from "./timeline";
import { Button, Card } from "./ui";

/**
 * Het geluid staat vooraf klaar op de klok van het geluid zelf, zodat het ook klinkt als het toestel de pagina op de
 * achtergrond afknijpt. Web Audio vraagt Android niet om alleenrecht, dus muziek van een andere app speelt door.
 */
class Sound {
  private ctx = new AudioContext();
  private out = this.ctx.createGain();
  private planned: OscillatorNode[] = [];
  private hum: OscillatorNode;
  private zero = 0;
  constructor(on: boolean) {
    this.out.connect(this.ctx.destination); this.volume(on);
    // Een onhoorbare toon: een pagina die geluid maakt, wordt op de achtergrond niet stilgezet.
    this.hum = this.ctx.createOscillator(); const g = this.ctx.createGain(); g.gain.value = 0.0007; this.hum.frequency.value = 30; this.hum.connect(g).connect(this.ctx.destination); this.hum.start();
  }
  volume(on: boolean) { this.out.gain.value = on ? 1 : 0; }
  private tone(at: number, hz: number, length: number, loud = 0.5) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = "triangle"; o.frequency.value = hz;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.01); g.gain.setValueAtTime(loud, at + length - 0.04); g.gain.linearRampToValueAtTime(0, at + length);
    o.connect(g).connect(this.out); o.start(at); o.stop(at + length); this.planned.push(o);
  }
  private cue(sound: Cue["sound"], at: number) {
    if (sound === "tick") this.tone(at, 660, 0.09, 0.35);
    if (sound === "up") { this.tone(at, 784, 0.16); this.tone(at + 0.17, 1047, 0.16); this.tone(at + 0.34, 1319, 0.45, 0.7); }
    if (sound === "down") { this.tone(at, 784, 0.22); this.tone(at + 0.23, 523, 0.5); }
    if (sound === "end") [523, 659, 784, 1047].forEach((hz, i) => this.tone(at + i * 0.18, hz, i === 3 ? 0.7 : 0.17));
  }
  /** Zet alles klaar vanaf dit moment in het schema. */
  play(cues: Cue[], t: number) { this.stop(); void this.ctx.resume(); const zero = this.ctx.currentTime - t; this.zero = zero; for (const c of cues) if (c.at > t - 0.05) this.cue(c.sound, Math.max(this.ctx.currentTime, zero + c.at)); }
  /** Hoeveel seconden het geluid afwijkt, bijvoorbeeld na een telefoongesprek. */
  drift(t: number) { return Math.abs(this.ctx.currentTime - this.zero - t); }
  stop() { for (const o of this.planned) try { o.stop(); o.disconnect(); } catch { /* al klaar */ } this.planned = []; }
  close() { this.stop(); this.hum.stop(); void this.ctx.close(); }
}

/** De stand van de klok: `at` is waar je was toen hij voor het laatst startte of stilstond, `since` wanneer dat was. */
type Clock = { at: number; since: number | null };
const read = (c: Clock) => c.at + (c.since === null ? 0 : (Date.now() - c.since) / 1000);

const from = (at: number): Clock => ({ at, since: Date.now() });

/** De korte blokken als tijdlijn, met de timer. Er wordt niets bewaard. */
export function BlockTimer({ tip }: { tip: SportTip }) {
  const [count, setCount] = useState<BlockCount>(6), [open, setOpen] = useState(false), [time, setTime] = useState<Clock | null>(null), [t, setT] = useState(0), [loud, setLoud] = useState(true), [floating, setFloating] = useState<"no" | "ready" | "on">("no"), [note, setNote] = useState("");
  const video = useRef<HTMLVideoElement>(null), sound = useRef<Sound | null>(null), state = useRef<Clock | null>(null), plan = blockPlan(count), here = blockAt(plan, t), running = !!time && time.since !== null, started = !!time, wanted = open || started;

  /** De enige plek waar de klok verandert: scherm, geluid en video volgen. */
  const set = (c: Clock | null) => {
    state.current = c; setTime(c); setT(c ? read(c) : 0);
    const v = video.current;
    if (!c) { sound.current?.close(); sound.current = null; v?.pause(); if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => {}); return; }
    if (c.since === null) { sound.current?.stop(); v?.pause(); return; }
    sound.current ??= new Sound(loud); sound.current.play(blockCues(plan), read(c));
    if (v?.src) { v.currentTime = Math.min(read(c), planLength(plan)); void v.play().catch(() => {}); }
  };
  const start = () => { setNote(""); set(from(0)); };
  const pause = () => { const c = state.current; if (c?.since != null) set({ at: read(c), since: null }); };
  const resume = () => { const c = state.current; if (c && c.since === null) set(from(c.at)); };
  const skip = () => { const s = here && here.now.to; if (s) set(running ? from(s) : { at: s, since: null }); };
  const latest = useRef({ pause, resume, set }); useEffect(() => { latest.current = { pause, resume, set }; });

  // De video van het zwevende venster. Lukt laden niet, dan werkt de timer gewoon zonder.
  useEffect(() => {
    const v = video.current; if (!wanted || !v || !document.pictureInPictureEnabled) return;
    let url = "", gone = false;
    const enter = () => setFloating("on"), leave = () => { setFloating("ready"); setNote(""); };
    v.addEventListener("enterpictureinpicture", enter); v.addEventListener("leavepictureinpicture", leave);
    void fetch(new URL(`assets/blokken-${count}-v1.webm`, document.baseURI)).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => { if (gone) return; url = URL.createObjectURL(b); v.src = url; }).catch(() => {});
    return () => { gone = true; v.removeEventListener("enterpictureinpicture", enter); v.removeEventListener("leavepictureinpicture", leave); setFloating("no"); v.removeAttribute("src"); v.load(); if (url) URL.revokeObjectURL(url); };
  }, [count, wanted]);

  useEffect(() => {
    if (!running) return;
    const length = planLength(blockPlan(count));
    let kind = "", lock: WakeLockSentinel | null = null;
    const tick = () => {
      const now = read(state.current!), s = blockAt(blockPlan(count), now); setT(now);
      if (s && kind && s.now.kind !== kind && s.now.kind !== "cool") navigator.vibrate?.(s.now.kind === "hard" ? [300, 100, 300] : 500);
      kind = s?.now.kind ?? "";
      if (now < length && (sound.current?.drift(now) ?? 0) > 0.4) sound.current!.play(blockCues(blockPlan(count)), now);
      if (now >= length + 8) { latest.current.set(null); setOpen(false); }
    };
    const awake = () => { if (document.visibilityState === "visible") void navigator.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {}); };
    // Terug in beeld: het toestel zette een video zonder venster stil, dus zet hem weer gelijk.
    const back = () => { awake(); const v = video.current; if (document.visibilityState === "visible" && v?.src && state.current) { v.currentTime = read(state.current); void v.play().catch(() => {}); } };
    const id = setInterval(tick, 250); awake(); document.addEventListener("visibilitychange", back);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", back); void lock?.release().catch(() => {}); };
  }, [running, count]);
  useEffect(() => () => { sound.current?.close(); sound.current = null; }, []);

  // Pauze en verder in het zwevende venster zelf. Een pauze door het toestel, zoals bij het sluiten van het venster, telt niet.
  const inWindow = () => document.pictureInPictureElement === video.current;
  const onPause = () => setTimeout(() => { const v = video.current; if (v?.paused && !v.ended && inWindow()) latest.current.pause(); }, 250);
  const onPlay = () => { if (inWindow()) latest.current.resume(); };
  const float = async () => {
    const v = video.current; if (!v) return;
    try { if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return; } if (state.current?.since != null) await v.play(); await v.requestPictureInPicture(); setNote("Open nu een andere app. Het venster blijft erboven staan."); }
    catch { setNote("Een zwevend venster lukt niet op dit toestel. Het geluid loopt wel door."); }
  };

  const soon = here && here.left <= 10 ? nextText(here.now, here.next) : null, label = here && BLOCK_TEXT[here.now.kind];
  return (
    <Card {...(started ? { "data-bezig": "" } : {})}>
      <div className="mb-3 flex items-start justify-between gap-3"><div><h2 className="leading-snug">Korte blokken op de fiets</h2><p className="text-sm text-fg-2">Na je kracht</p></div>
        <Explain title={tip.title}><p className="text-fg-2">{tip.why}</p><p className="font-medium">{tip.step}</p><p className="text-fg-2">De timer laat zien en horen wanneer je wisselt. Drie tikken tellen af, daarna klinkt een stijgend geluid voor zwaarder en een dalend geluid voor lichter.</p></Explain></div>
      <Timeline plan={plan} t={started ? t : undefined} label={`Tijdlijn van ${planLength(plan) / 60} minuten: vijf minuten infietsen, ${count} keer één minuut zwaar en twee minuten licht, en twee minuten uitfietsen`} legend={[{ kind: "warm", text: "In- en uitfietsen" }, { kind: "hard", text: "Zwaar, 1 min" }, { kind: "easy", text: "Licht, 2 min" }]} />
      <div className="mt-4"><Facts items={[{ icon: Clock3, value: `${planLength(plan) / 60} min`, label: "In totaal" }, { icon: Zap, value: `${count}×`, label: "Zwaar" }, { icon: RefreshCw, value: "80–90", label: "Rpm" }, { icon: ArrowUp, value: "+2 tot 4", label: "Standen" }]} /></div>
      {!started && <Choice className="mt-4" label="Aantal blokken" value={count} onChange={setCount} options={BLOCK_COUNTS.map((n) => ({ value: n, label: `${n} blokken` }))} />}
      <video ref={video} muted playsInline preload="auto" aria-hidden tabIndex={-1} onLoadedMetadata={() => { setFloating("ready"); const c = state.current; if (c && video.current) { video.current.currentTime = read(c); if (c.since !== null) void video.current.play().catch(() => {}); } }} onPause={onPause} onPlay={onPlay} className="pointer-events-none fixed bottom-0 left-0 size-px opacity-0" />
      <Button variant="primary" size="lg" className="mt-3 w-full" onClick={() => { if (!started) start(); setOpen(true); }}><Timer />{here && started ? `${label!.title}, nog ${clock(here.left)}` : "Start de timer"}</Button>
      <Sheet open={open} onOpenChange={setOpen} title="Korte blokken">
        {started && <>
          <div data-testid="blok" className="rounded-2xl px-4 py-6 text-center text-white" style={{ background: BLOCK_COLOR[here?.now.kind ?? "cool"] }}>
            <p className="text-4xl font-semibold" aria-live="polite">{label?.title ?? "Klaar"}</p>
            <p className="figure my-3 text-[6.5rem] leading-none">{here ? clock(here.left) : "0:00"}</p>
            <p className="text-lg">{label?.how ?? "Goed gedaan"}</p>
            <p className={soon ? "mt-4 rounded-[10px] bg-white py-2 text-2xl font-semibold text-black" : "mt-4 py-2 text-2xl"}>{soon ?? (here?.now.block ? `Blok ${here.now.block} van ${count}` : "\u00a0")}</p>
          </div>
          <div aria-hidden className="mt-3 flex gap-0.5">{plan.map((s) => <span key={s.from} className="h-2 overflow-hidden rounded-full" style={{ flexGrow: s.to - s.from, background: `color-mix(in srgb, ${BLOCK_COLOR[s.kind]} 25%, var(--card))` }}><span className="block h-full" style={{ background: BLOCK_COLOR[s.kind], width: `${Math.max(0, Math.min(1, (t - s.from) / (s.to - s.from))) * 100}%` }} /></span>)}</div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="primary" onClick={running ? pause : resume}>{running ? <><Pause />Pauze</> : <><Play />Verder</>}</Button>
            <Button onClick={skip} disabled={!here}><SkipForward />Volgende stuk</Button>
            <Button onClick={() => { sound.current?.volume(!loud); setLoud(!loud); }} aria-pressed={loud}>{loud ? <Volume2 /> : <VolumeX />}{loud ? "Geluid aan" : "Geluid uit"}</Button>
            <Button onClick={() => { set(null); setOpen(false); }}>Stoppen</Button>
            {floating !== "no" && <Button className="col-span-2" onClick={float}><PictureInPicture2 />{floating === "on" ? "Zwevend venster sluiten" : "Zwevend venster"}</Button>}
          </div>
          {note && <p className="mt-3 text-sm text-fg-2" role="status">{note}</p>}
        </>}
      </Sheet>
    </Card>
  );
}
