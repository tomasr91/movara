import { clock } from "@/lib/format";
import { toLongNotes, toNotes } from "./coach-notes";
import { addDays } from "./dates";
import type { Obj } from "./garmin-parse";
import { analyse, type CoachData } from "./insights";
import { holdOff, nextUp } from "./next-up";
import { gymPlan, runPlan } from "./plan";
import { contradicts, lastSession, toSessionTips } from "./session-brief";
import type { ActivityRow } from "./types";

/** Zoveel dagen vooruit moet een tekst van Claude nog kloppen met het schema, want je traint niet altijd de volgende dag. */
const AHEAD = 4;
/** De opgehaalde bestanden geven kracht alleen als sets. Voor rust en "Volgende" telt zo'n dag ook als training. */
function withGym(d: CoachData): CoachData {
  const days = [...new Set(d.lifts.filter((l) => !l.loose).map((l) => l.date))].filter((x) => !d.activities.some((a) => a.date === x && a.category === "strength"));
  return { ...d, activities: [...d.activities, ...days.map((date) => ({ id: `kracht${date}`, date, category: "strength", startedAt: `${date}T12:00:00Z`, durationS: 0, distanceM: null, source: "commit" }) as ActivityRow)] };
}
const planOn = (d: CoachData, n: number) => { const on = { ...d, today: addDays(d.today, n) }, s = analyse(on); return { machines: gymPlan(on, s, [], Infinity).machines, run: runPlan(on, s) }; };

/** Wat de app zelf adviseert. Hier schrijft Claude de dagelijkse tips omheen. */
export function appAdvice(raw: CoachData) {
  const d = withGym(raw), s = analyse(d), { machines, run } = planOn(d, 0);
  return {
    vandaag: d.today, volgende: nextUp(d, { strength: d.aims.strength, cardio: d.aims.cardio }), nu_liever_niet: { gym: holdOff(d, "gym", s), hardlopen: holdOff(d, "run", s) },
    apparaten: machines.map((m) => ({ naam: m.name, keer: m.times, set: m.set, waarom: m.why })),
    loop: { advies: run.today.title, duur: run.length, tempo: run.pace === null ? null : clock(run.pace), hartslag_onder: run.limit === null ? null : run.limit + 1, pas_vanaf: run.from, uitleg: run.today.step },
  };
}

/** Wat er in inbox/coach.json niet klopt met het advies van de app. Leeg betekent dat alles elkaar volgt. */
export function checkCoach(raw: unknown, data: CoachData): string[] {
  const d = withGym(data), now = planOn(d, 0), plans = [now, ...Array.from({ length: AHEAD }, (_, i) => ({ ...planOn(d, i + 1), run: now.run }))], out: string[] = [];
  const check = (name: string, ask: string, text: string) => { if (plans.some((p) => contradicts(ask, text, p))) out.push(`${name}: "${ask}" zegt iets anders dan het schema of de rustdagen`); };
  const notes = toNotes(raw), tips = toSessionTips(raw);
  if (!notes) return ["het bestand heeft geen geldige vorm"];
  for (const n of notes.items) { check(`items/${n.key}`, n.step, n.title); if (n.now) check(`items/${n.key} (now)`, n.now, n.title); }
  if (notes.items.length && !notes.items.some((n) => n.now)) out.push("items: geen enkel punt heeft een kort advies (now) voor Home");
  const long = toLongNotes(raw);
  if ((raw as Obj).long && !long) out.push("long: geen geldige vorm");
  for (const n of long?.items ?? []) { check(`long/${n.key}`, n.step, n.title); if (n.now) check(`long/${n.key} (now)`, n.now, n.title); else out.push(`long/${n.key}: heeft geen kort advies (now)`); if (notes.items.some((x) => x.key === n.key)) out.push(`long/${n.key}: staat ook bij deze week`); }
  for (const t of tips) {
    check(`next/${t.session}/${t.key}`, t.title, t.text);
    const last = lastSession(d.activities, t.session, d.today); if (t.after !== last) out.push(`next/${t.session}/${t.key}: "after" hoort ${last} te zijn`);
  }
  // Het verslag kijkt terug. Advies staat daar al, uit het schema.
  const points = ((raw as Obj).reports as Record<string, Obj[]> | undefined)?.[d.today];
  for (const p of Array.isArray(points) ? points : []) if (/volgende keer|volgende training|volgende loop|probeer|\bneem\b/i.test(`${p?.title} ${p?.text}`)) out.push(`reports/${d.today}/${p?.key}: geeft advies, maar hoort alleen terug te kijken`);
  return out;
}
