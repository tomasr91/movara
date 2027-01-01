import { clock, dec, km } from "@/lib/format";
import type { Race } from "./aims";
import { planLength, runWalk, steadyPlan, type Segment } from "./blocks";
import { addDays, diffDays } from "./dates";
import { zoneShare } from "./fitness";
import type { CoachData } from "./insights";
import type { RunPlan } from "./plan";
import { kmh, raceView } from "./race";
import { lastEasyPace, nextMinutes } from "./run-analysis";
import { calmTip, rest, runRest, tipsFor, type Signal, type SportTip } from "./sport-tip";
import type { ActivityRow } from "./types";

const HREF = "/analyse?deel=cardio";
/** Na ineens veel meer lopen wordt de volgende loop niet langer dan dit. */
const SUDDEN_MAX = 40;
/** Pas met genoeg gewone loops in vier weken, en een loop van de halve afstand, komen er kilometers in je doeltempo bij. */
const BASE_RUNS = 4;
/** Zo dicht bij beide delen van je doel is het tijd om het te proberen. */
const NEARLY = 0.97;

/** Kilometers in je doeltempo, met steeds twee minuten rustig ertussen. */
export function paceBlocks(n: number, pace: number): Segment[] {
  const out: Segment[] = [], add = (kind: Segment["kind"], minutes: number, block: number | null) => { const from = out.at(-1)?.to ?? 0; out.push({ kind, from, to: from + minutes * 60, block }); };
  add("warm", 10, null);
  for (let i = 1; i <= n; i++) { add("hard", Math.max(1, Math.round(pace / 60)), i); if (i < n) add("easy", 2, i); }
  add("cool", 5, null);
  return out;
}
/** Een loop met minstens twee kilometers in je doeltempo, of vijf minuten zwaar. */
const firm = (a: ActivityRow, aim: Race) => (a.splits ?? []).filter((s) => s.km >= 0.99 && s.seconds / s.km <= aim.pace * 1.03).length >= 2 || (!!a.hrZones && a.hrZones.seconds[3] + a.hrZones.seconds[4] >= 300);

/**
 * Wat je loopt op weg naar een afstand in een tempo. Eerst de afstand: rustig, en steeds vijf minuten langer. Is de basis er, dan
 * wisselt dat af met kilometers in je doeltempo, hooguit één keer per week. Rust gaat altijd voor.
 */
export function racePlan(d: CoachData, aim: Race, signals: Signal[] = []): RunPlan {
  const calm = signals.find(rest), first = calm ? calmTip(calm) : null, legs = runRest(d), tips = tipsFor(d, "run"), less = tips.find((t) => t.key === "run_less");
  const runs = d.activities.filter((a) => a.category === "run" && a.date <= d.today).sort((a, b) => b.startedAt.localeCompare(a.startedAt)), l = runs[0], near = !!l && diffDays(d.today, l.date) < 42;
  const v = raceView(d.activities, d.today, aim), easyAt = lastEasyPace(d.activities, d.today, d.easyHr), limit = d.easyHr ? d.easyHr - 1 : zoneShare(runs.slice(0, 5))?.easy ?? null;
  // Na een korte loop met tempo groeit de lange loop door vanaf de vorige lange.
  const long = runs.filter((a) => a.date > addDays(d.today, -21) && !firm(a, aim)).sort((a, b) => b.durationS - a.durationS)[0] ?? l, most = Math.min(90, Math.max(45, Math.ceil((aim.km * (easyAt ?? aim.pace * 1.2)) / 300) * 5));
  const grown = nextMinutes(long, most), far = first ? { minutes: 30, longer: false } : less ? { minutes: 20, longer: false } : legs?.sudden ? { minutes: Math.min(SUDDEN_MAX, grown.longer ? grown.minutes - 5 : grown.minutes), longer: false } : grown;
  const month = new Set(runs.filter((a) => a.date > addDays(d.today, -28)).map((a) => a.date)).size, goal = `${dec(aim.km)} km op ${dec(kmh(aim.pace))} km/u`, blocked = !!first || !!less || !!legs?.sudden;
  const share = v.longest ? v.longest.km / aim.km : 0, quick = v.speed ? aim.pace / v.speed.pace : 0, base = month >= BASE_RUNS && share >= 0.5, recent = runs.some((a) => a.date > addDays(d.today, -7) && firm(a, aim));
  const calmly = limit ? `${easyAt ? `Loop rond ${clock(easyAt)} per kilometer. ` : ""}Blijf onder de ${limit + 1} slagen per minuut. Wandel gerust een stukje als je hartslag te hoog wordt.` : "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt.";

  let today: SportTip, shape: Segment[], pace = easyAt;
  if (less) { today = less; shape = steadyPlan(far.minutes); }
  else if (!near) {
    today = { key: "run_start", title: "Begin rustig", why: runs.length ? "Je laatste loop is een tijd geleden." : `Dit is de eerste stap naar ${goal}.`, step: "Wissel een kwartier lang één minuut hardlopen af met één minuut wandelen.", href: HREF };
    shape = runWalk();
  } else if (!blocked && !v.reached && base && !recent && share >= NEARLY && quick >= NEARLY) {
    today = { key: "run_goal", title: `Probeer ${goal}`, why: `Je liep al ${km(v.longest!.km * 1000)}, en naar schatting haal je nu ${dec(kmh(v.speed!.pace))} km/u op ${dec(aim.km)} km.`, step: `Loop de eerste twee kilometer iets rustiger dan ${clock(aim.pace)} en ga daarna naar dat tempo. Kies een dag waarop je uitgerust bent.`, href: HREF };
    shape = steadyPlan(Math.round((aim.km * aim.pace) / 60)); pace = aim.pace;
  } else if (!blocked && base && !recent && !firm(l, aim) && quick < 1) {
    const n = Math.min(4, Math.max(2, Math.round(v.longest!.km / 2.5)));
    today = { key: "run_pace", title: `Loop ${n} keer 1 kilometer in je doeltempo`, why: `Je kunt al ${km(v.longest!.km * 1000)} lopen. Nu went je lichaam aan ${dec(kmh(aim.pace))} km/u, in stukken die je goed aankunt.`, step: `Loop 10 minuten rustig in. Loop dan ${n} keer 1 kilometer in ${clock(aim.pace)}, met steeds 2 minuten heel rustig ertussen. Loop 5 minuten uit.`, href: HREF };
    shape = paceBlocks(n, aim.pace); pace = aim.pace;
  } else {
    today = { key: "run_easier", title: `Loop ${far.minutes} minuten rustig`, why: first ? "Je herstel vraagt om een lichte training. Korter mag ook." : `${far.longer ? "Je hield je langste loop goed vol, dus er kan vijf minuten bij. " : ""}${share < 1 ? `Met rustige loops die steeds iets langer worden kom je aan ${dec(aim.km)} km.` : "Rustige loops houden je afstand vast en kosten weinig herstel."}`, step: calmly, href: HREF };
    shape = steadyPlan(far.minutes);
  }
  const later = blocked ? [] : tips.filter((t) => t.key === "run_even");
  return { from: legs && legs.from > d.today ? legs.from : null, first, today, later, shape, length: `${Math.round(planLength(shape) / 60)} min`, pace, lastHr: l?.avgHr ?? null, limit, last: l ? { date: l.date, text: l.distanceM ? `${km(l.distanceM)}, ${clock(l.durationS / (l.distanceM / 1000))} per kilometer` : `${Math.round(l.durationS / 60)} minuten` } : null };
}
