import { clock, dateShort, dec, kg, km } from "@/lib/format";
import { weeklySlope } from "./body";
import { addDays, diffDays } from "./dates";
import { pacing, zoneShare } from "./fitness";
import type { CoachData } from "./insights";
import { AIMS, HELPED, fewer, setsPerTraining } from "./aims";
import { workSets } from "./strength";
import { SAME, strengthTrends } from "./strength-tests";
import type { ActivityRow, LiftSession, MuscleId } from "./types";
import { CARDIO_MIN_S } from "./week-goal";

/** Een tip over hoe je traint: zwaarder, lichter, langer, harder, rustiger of anders. Nooit over of je deze week nog moet. */
export type SportTip = { key: string; title: string; why: string; step: string; href: string; /** De apparaten waar de tip over gaat, voor de plaatjes. */ machines?: string[] };
/** Eén dag waarop je trainde. */
type Day = { lifts: LiftSession[]; runs: ActivityRow[]; rides: ActivityRow[] };
/** Een tip die ook weet waaraan je ziet dat je hem opvolgde. Geeft dan wat er gelukt is, in de vorm "je ging van 63 naar 66 kg". */
type Rule = SportTip & { done?: (day: Day) => string | null };
export type Signal = { key: string; confidence: string; observation: string };

const STRENGTH = "/analyse?deel=kracht", CARDIO = "/analyse?deel=cardio";
const median = (n: number[]) => { const s = [...n].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const and = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} en ${n.at(-1)}` : n[0]);
export const label = (name: string) => name.replace(/ \(machine\)$/, "").toLowerCase();

/** Eén oefening in één training: het hoogste gewicht en het laagste aantal herhalingen daarmee. */
type Top = { slug: string; name: string; date: string; weight: number; reps: number; first: number; target: number; sets: number; step: number; rir: number | null; id: string; planned: boolean; primary: MuscleId[] };
function top(l: LiftSession, maxReps: number): Top | null {
  const sets = workSets(l); if (!sets.length || l.bodyweight) return null;
  const weight = Math.max(...sets.map((s) => s.weightKg)), main = sets.filter((s) => s.weightKg === weight), rirs = main.flatMap((s) => (s.rir === null ? [] : [s.rir]));
  return weight > 0 ? { slug: l.exerciseSlug, id: l.exerciseId, name: label(l.exerciseName), date: l.date, weight, reps: Math.min(...main.map((s) => s.reps)), first: main[0].reps, target: l.repMax ?? maxReps, sets: sets.length, step: l.incrementKg, rir: rirs.length ? Math.min(...rirs) : null, planned: l.repMin !== null, primary: l.primary } : null;
}
/** Rond af op de stap van de oefening, of op hele kilo's als het gewicht daar nu ook niet op past, zoals bij EGYM. */
export const fit = (n: number, t: Top) => { const s = t.step > 0 && Number.isInteger(t.weight / t.step) ? t.step : 1; return Math.round(n / s) * s; };
export const heavier = (t: Top) => { const s = fit(t.weight * 1.05, t); return s > t.weight ? s : t.weight + (t.step > 0 && Number.isInteger(t.weight / t.step) ? t.step : 1); };

/** Wat je doet als je kracht op een apparaat stilstaat. */
type Push = { move: "heavier" | "lighter"; weight: number; reps: number; /** Bij je onderrug: na een lichtere periode weer in kleine stappen omhoog. */ build: boolean };
/** Minder herhalingen met meer gewicht. Je onderrug gaat eerst lichter en bouwt daarna rustig op. Null als je eerst nog alle herhalingen moet halen, of net opnieuw hebt opgebouwd. */
function push(h: Top[], maxReps: number): Push | null {
  const t = h.at(-1)!;
  if (t.reps < Math.min(t.target, maxReps)) return null;
  if (t.primary[0] !== "lower_back") return { move: "heavier", weight: heavier(t), reps: fewer(maxReps).to, build: false };
  const near = h.filter((x) => x.date > addDays(t.date, -42)), most = Math.max(...near.map((x) => x.weight)), step = Math.max(fit(t.weight * 1.025, t), t.weight + Math.max(1, fit(1, t)));
  if (t.weight < most) return { move: "heavier", weight: Math.min(most, step), reps: maxReps, build: true };
  return near.some((x) => x.weight <= t.weight * 0.93) ? null : { move: "lighter", weight: fit(t.weight * 0.9, t), reps: maxReps, build: false };
}

/** Oefening om voor te stellen als een spiergroep vier weken lang geen eigen oefening kreeg. Volgorde is volgorde van voorkeur. Kuiten staan er niet bij: die werken bij lopen en fietsen al genoeg. */
const MISSING: [MuscleId, string, string?][] = [["shoulders", "de shoulder press", "shoulder-press-machine"], ["biceps", "een bicepsoefening", "commit-biceps-curl"], ["triceps", "een tricepsoefening", "commit-triceps-press"], ["back", "roeien of de lat pulldown", "lat-pulldown"], ["chest", "de chest press", "chest-press-machine"], ["quads", "de leg press", "leg-press"], ["hamstrings", "de leg curl", "seated-leg-curl"], ["abs", "een buikapparaat", "commit-abdominal-crunch"], ["lower_back", "de back extension", "commit-back-extension"]];
const MUSCLE: Partial<Record<MuscleId, string>> = { back: "bovenrug", chest: "borst", quads: "bovenbenen", hamstrings: "hamstrings", shoulders: "schouders", abs: "buik", lower_back: "onderrug", triceps: "triceps", biceps: "biceps" };

/** Het hoogste gewicht op één oefening op die dag. */
const onDay = (day: Day, slug: string) => { const l = day.lifts.find((x) => x.exerciseSlug === slug); return l ? top(l, Infinity) : null; };
const found = (parts: (string | null)[]) => { const p = parts.filter((x) => x !== null); return p.length ? and(p) : null; };
const moved = (t: Top, now: Top) => `je ging op de ${t.name} van ${kg(t.weight)} naar ${kg(now.weight)}`;

/** Per apparaat van de laatste vier weken wat eraan opvalt. De tips noemen het belangrijkste, het overzicht voor de gym alles. */
export function judge({ lifts, tests, today, aims: { focus, maxReps } }: CoachData) {
  const recent = lifts.filter((l) => l.date > addDays(today, -28) && l.date <= today && workSets(l).length), by = new Map<string, Top[]>();
  // Deed je op een oefening ooit een gewicht dat niet op de stap past, dan telt dat apparaat per kilo, zoals bij EGYM. Anders werd 15 kg meteen 20.
  const perKilo = new Set(lifts.filter((l) => l.incrementKg > 0 && workSets(l).some((s) => !Number.isInteger(s.weightKg / l.incrementKg))).map((l) => l.exerciseSlug));
  for (const t of lifts.filter((l) => l.date > addDays(today, -70) && l.date <= today).map((l) => top(perKilo.has(l.exerciseSlug) ? { ...l, incrementKg: 1 } : l, maxReps))) if (t) (by.get(t.slug) ?? by.set(t.slug, []).get(t.slug)!).push(t);
  const all = [...by.values()].map((h) => h.sort((a, b) => a.date.localeCompare(b.date))).filter((h) => h.at(-1)!.date > addDays(today, -28));

  // Te zwaar: duidelijk minder herhalingen dan op de andere oefeningen van dezelfde dag, al vanaf de eerste set. Met een schema verschilt dat aantal met opzet.
  const heavy = all.flatMap((h) => {
    const t = h.at(-1)!, same = all.flatMap((x) => x.filter((y) => y.date === t.date && y.slug !== t.slug && !y.planned)), goal = !t.planned && same.length >= 3 ? Math.min(maxReps, median(same.map((y) => y.reps))) : 0;
    return goal && t.first < goal && t.reps <= goal - 3 && t.reps <= 8 ? [{ ...t, goal: Math.round(goal), next: fit((t.weight * (1 + t.reps / 30)) / (1 + goal / 30), t) }] : [];
  }).filter((t) => t.next < t.weight).sort((a, b) => b.date.localeCompare(a.date) || a.reps - b.reps), used = new Set(heavy.map((t) => t.slug));
  // Staat je onderrug stil, dan gaat die voorzichtig: eerst lichter, zie `push`.
  const trends = strengthTrends(tests, today), careful = new Set(trends.filter((t) => t.stalledWeeks !== null && by.get(t.slug)?.at(-1)?.primary[0] === "lower_back").map((t) => t.slug));
  // Te licht: drie keer of vaker hetzelfde gewicht, en elke keer alle herhalingen gehaald.
  const light = all.flatMap((h) => {
    const t = h.at(-1)!, i = h.findLastIndex((x) => x.weight !== t.weight || x.reps < t.target || (x.rir !== null && x.rir < 1)), run = h.slice(i + 1);
    return !used.has(t.slug) && !careful.has(t.slug) && run.length >= 3 && diffDays(t.date, run[0].date) >= 10 ? [{ ...t, times: run.length }] : [];
  }).sort((a, b) => b.times - a.times || b.weight - a.weight);
  for (const t of light) used.add(t.slug);

  // Eerder ging er meer: minstens 10% zwaarder met evenveel herhalingen.
  const back = all.flatMap((h) => { const t = h.at(-1)!, b = h.filter((x) => x.reps >= t.reps && x.weight >= t.weight * 1.1).sort((x, y) => y.weight - x.weight || y.date.localeCompare(x.date))[0]; return b && !used.has(t.slug) && !careful.has(t.slug) ? [{ t, b }] : []; }).sort((x, y) => y.b.weight / y.t.weight - x.b.weight / x.t.weight);

  // Alleen waar twee sets de bedoeling zijn (`setsPerTraining`): een tweede set waar de krachtmeting terugliep of stilstaat en je er nog maar één doet. De laatste liep het verst terug.
  const sets = (id: string) => { const n = recent.filter((l) => l.exerciseId === id).map((l) => workSets(l).length); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0; };
  const weak = trends.filter((t) => t.change !== null && t.change < SAME && sets(t.id) > 0 && sets(t.id) < 1.7 && setsPerTraining(recent.find((l) => l.exerciseId === t.id)!.primary, focus) > 1);

  // Staat het met meer sets nog steeds weken stil, dan helpt meer gewicht met minder herhalingen beter dan nog meer van hetzelfde.
  const stuck = trends.filter((t) => t.stalledWeeks !== null && sets(t.id) > 0 && !used.has(t.slug) && !weak.some((w) => w.id === t.id)).sort((a, b) => b.stalledWeeks! - a.stalledWeeks!).flatMap((t) => { const h = by.get(t.slug), next = h?.length ? push(h, maxReps) : null; return next ? [{ ...t, next }] : []; });
  return { recent, by, all, heavy, light, back, weak, stuck };
}

function strengthTips(d: CoachData): Rule[] {
  const { focus, maxReps } = d.aims, j = judge(d), { recent, by } = j, heavy = j.heavy.slice(0, 2), light = j.light.slice(0, 2), back = j.back[0], weak = j.weak.at(-1), stuck = j.stuck[0], out: Rule[] = [];
  if (!recent.length) return out;
  if (heavy.length) out.push({
    key: "lighter", machines: heavy.map((t) => t.slug), title: `Zet de ${and(heavy.map((t) => t.name))} iets lichter`, href: STRENGTH,
    why: `Je haalde ${and(heavy.map((t) => `${t.reps} herhalingen op de ${t.name}`))}, op je andere oefeningen die dag ongeveer ${heavy[0].goal}.`,
    step: `Probeer ${and(heavy.map((t) => `${kg(t.next)} in plaats van ${kg(t.weight)}`))}, zodat je de hele set netjes afmaakt.`,
    done: (day) => found(heavy.map((t) => { const now = onDay(day, t.slug); return now && now.weight < t.weight && now.reps > t.reps ? `je haalde ${now.reps} herhalingen op de ${t.name} met ${kg(now.weight)}` : null; })),
  });
  if (light.length) out.push({
    key: "heavier", machines: light.map((t) => t.slug), title: `Zet de ${and(light.map((t) => t.name))} wat zwaarder`, href: STRENGTH,
    why: `Je haalde de laatste ${light.at(-1)!.times} keer al je herhalingen met hetzelfde gewicht.`,
    step: `Probeer ${and(light.map((t) => `${kg(heavier(t))} op de ${t.name}`))}. Een paar herhalingen minder is dan prima.`,
    done: (day) => found(light.map((t) => { const now = onDay(day, t.slug); return now && now.weight > t.weight ? moved(t, now) : null; })),
  });
  if (back) out.push({
    key: "back_up", machines: [back.t.slug], title: `Er kan meer op de ${back.t.name}`, href: STRENGTH,
    why: `Op ${dateShort(back.b.date)} deed je ${back.b.reps} keer ${kg(back.b.weight)}, de laatste keer ${back.t.reps} keer ${kg(back.t.weight)}.`,
    step: `Ga de volgende keer naar ${kg(fit((back.b.weight + back.t.weight) / 2, back.t))}. Had je een reden om te verlagen, zoals pijn, laat het dan zo.`,
    done: (day) => { const now = onDay(day, back.t.slug); return now && now.weight > back.t.weight * 1.05 && now.reps >= Math.min(8, back.t.reps - 2) ? moved(back.t, now) : null; },
  });
  if (weak) out.push({
    key: "second_set", machines: [weak.slug], title: `Doe een tweede set op de ${label(weak.name)}`, href: STRENGTH,
    why: `Je doet er meestal één set en je krachtmeting ging van ${kg(weak.from!.value)} naar ${kg(weak.now)}.`,
    step: "Neem twee minuten rust en doe daarna dezelfde set nog een keer.",
    done: (day) => { const l = day.lifts.find((x) => x.exerciseId === weak.id), n = l ? workSets(l).length : 0; return n >= 2 ? `je deed ${n} sets op de ${label(weak.name)}` : null; },
  });
  if (stuck) out.push({
    key: "stuck", machines: [stuck.slug], title: stuck.next.build ? `Zet de ${label(stuck.name)} weer een stapje zwaarder` : stuck.next.move === "lighter" ? `Zet de ${label(stuck.name)} even wat lichter` : `Doe de ${label(stuck.name)} zwaarder, met ${fewer(maxReps).text} herhalingen`, href: STRENGTH,
    why: `Je kracht staat daar al ${stuck.stalledWeeks} weken stil.`, step: stuck.next.build ? `Neem nu ${kg(stuck.next.weight)} en ga elke training een klein stapje omhoog.` : stuck.next.move === "lighter" ? `Doe ${stuck.next.reps} herhalingen met ${kg(stuck.next.weight)} en ga daarna elke training een klein stapje omhoog.` : `Neem ${kg(stuck.next.weight)}. Haal je daar ${maxReps} herhalingen mee, dan kan het weer zwaarder.`,
    done: (day) => { const old = by.get(stuck.slug)?.at(-1), now = onDay(day, stuck.slug); return old && now && now.reps >= 6 && (stuck.next.move === "heavier" ? now.weight > old.weight : now.weight < old.weight) ? moved(old, now) : null; },
  });

  const gap = new Set(recent.map((l) => l.date)).size >= 3 && /* Wat in het rondje al meewerkt, vraagt alleen met nadruk een eigen oefening, net als bij `EXTRAS` in plan.ts. */ MISSING.filter(([m]) => focus.includes(m) || !HELPED.includes(m)).sort(([a], [b]) => +focus.includes(b) - +focus.includes(a)).find(([m]) => !recent.some((l) => l.primary.includes(m)));
  if (gap) out.push({
    key: `add:${gap[0]}`, machines: gap[2] ? [gap[2]] : [], title: `Doe er een oefening voor je ${MUSCLE[gap[0]]} bij`, href: STRENGTH,
    why: `In de laatste vier weken deed je geen oefening speciaal voor je ${MUSCLE[gap[0]]}.`, step: `Neem bijvoorbeeld ${gap[1]} mee, ${setsPerTraining([gap[0]], focus) > 1 ? "twee sets" : "één set"} van ${maxReps}.`,
    done: (day) => (day.lifts.some((l) => l.primary.includes(gap[0]) && workSets(l).length) ? `je trainde je ${MUSCLE[gap[0]]}` : null),
  });

  // Duwen tegenover trekken. Ontbreekt er al een hele spiergroep, dan zegt de tip hierboven genoeg.
  const setsFor = (rows: LiftSession[], m: MuscleId[]) => rows.filter((l) => l.primary.some((x) => m.includes(x))).reduce((n, l) => n + workSets(l).length, 0), PUSH: MuscleId[] = ["chest", "shoulders", "triceps"], PULL: MuscleId[] = ["back", "biceps"];
  const count = (m: MuscleId[]) => setsFor(recent, m), push = count(PUSH), pull = count(PULL);
  if (!gap && push + pull >= 8 && Math.max(push, pull) >= Math.min(push, pull) * 1.75) out.push(push > pull
    ? { key: "pull", title: "Doe er een trekoefening bij", href: STRENGTH, why: `Je deed de laatste vier weken ${push} sets duwen en ${pull} sets trekken.`, step: `Neem bijvoorbeeld roeien of de lat pulldown mee, twee sets van ${maxReps}.`, done: (day) => (setsFor(day.lifts, PULL) >= 2 && setsFor(day.lifts, PULL) >= setsFor(day.lifts, PUSH) ? "je trok evenveel of meer dan je duwde" : null) }
    : { key: "push", title: "Doe er een duwoefening bij", href: STRENGTH, why: `Je deed de laatste vier weken ${pull} sets trekken en ${push} sets duwen.`, step: `Neem bijvoorbeeld de chest press${focus.includes("shoulders") ? " of shoulder press" : ""} mee, twee sets van ${maxReps}.`, done: (day) => (setsFor(day.lifts, PUSH) >= 2 && setsFor(day.lifts, PUSH) >= setsFor(day.lifts, PULL) ? "je duwde evenveel of meer dan je trok" : null) });

  // Altijd hetzelfde aantal herhalingen.
  const reps = recent.flatMap((l) => workSets(l).map((s) => s.reps)), usual = median(reps), days = new Set(recent.map((l) => l.date)), down = usual > 8 && maxReps <= AIMS.maxReps;
  // Rond de 8 en 9 zit je al in het midden: dan is er naar boven geen ruimte meer. Wie zelf voor langere sets koos, hoeft niet omlaag.
  if (days.size >= 4 && (down || usual <= maxReps - 3) && reps.filter((r) => Math.abs(r - usual) <= 1).length >= reps.length * 0.9) out.push({
    key: "reps", title: down ? "Doe eens minder herhalingen met meer gewicht" : `Doe eens ${maxReps} herhalingen met iets minder gewicht`, href: STRENGTH,
    why: `Bijna al je sets van de laatste vier weken waren rond de ${Math.round(usual)} herhalingen.`,
    step: down ? "Doe een training met sets van 6 tot 8 en zet het gewicht ongeveer 10% hoger." : `Doe een training met sets van ${maxReps} en zet het gewicht ongeveer 10% lager.`,
    done: (day) => { const n = day.lifts.flatMap((l) => workSets(l).map((x) => x.reps)), m = n.length ? median(n) : usual; return (down ? m <= usual - 2 : m >= usual + 2) ? `je deed je sets nu met ongeveer ${Math.round(m)} herhalingen in plaats van ${Math.round(usual)}` : null; },
  });
  return out;
}

const minutes = (a: ActivityRow) => a.durationS / 60;
/** Zit het tempo steeds binnen ongeveer 12%? */
const steady = (rows: ActivityRow[]) => { const v = rows.flatMap((a) => (a.distanceM ? [a.distanceM / a.durationS] : [])); return v.length >= 3 && v.length >= rows.length * 0.7 && Math.max(...v) - Math.min(...v) <= median(v) * 0.12 ? median(v) : null; };

/** Ongeveer 25 minuten, dus het telt mee als cardio voor het weekdoel. */
export const BLOCKS = "Fiets vijf minuten licht in, rond 80 rpm. Zet de fiets dan zes keer één minuut 2 tot 4 standen zwaarder bij 80 tot 90 rpm, met steeds twee minuten licht ertussen. Kom je onder 70 rpm, dan staat hij te zwaar. Fiets twee minuten uit.";

function cardioTips({ activities, today, aims }: CoachData): Rule[] {
  const recent = activities.filter((a) => a.date > addDays(today, -42) && a.date <= today && minutes(a) >= 5).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const runs = recent.filter((a) => a.category === "run"), rides = recent.filter((a) => a.category === "ride"), out: Rule[] = [];
  if (!recent.length) return out;

  // Hartslag en kilometers van je horloge zeggen meer dan tempo alleen, dus die gaan voor.
  const zones = zoneShare(runs), these = zones && (zones.count > 1 ? `je laatste ${zones.count} loopjes` : "je laatste loop"), last = runs.at(-1);
  if (zones && zones.above >= 0.6) out.push({
    key: "run_easier", title: "Loop eens een stuk rustiger", href: CARDIO, why: `In ${these} zat je hartslag ${Math.round(zones.above * 100)}% van de tijd boven je rustige zone.`,
    step: zones.easy ? `Blijf een hele loop onder de ${zones.easy + 1} slagen per minuut. Wandel gerust een stukje als hij te hoog wordt.` : "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt.",
    done: (day) => { const z = zoneShare(day.runs); return z && z.above < 0.5 && z.above < zones.above ? `je hartslag zat ${Math.round((1 - z.above) * 100)}% van je loop in je rustige zone` : null; },
  });
  const evenRun = (day: Day) => (day.runs.some((a) => (a.splits ?? []).filter((x) => x.km >= 0.99).length >= 4 && !pacing(a)) ? "je liep van begin tot eind gelijkmatig" : null);
  const split = last && pacing(last), per = (n: number) => `${clock(n)} per kilometer`;
  if (split?.kind === "fast_start") out.push({ key: "run_even", title: "Begin je loop rustiger", href: `/activiteiten/${last!.id}`, why: `Op ${dateShort(last!.date)} liep je de eerste kilometer in ${clock(split.first)} en aan het eind ${per(split.last)}.`, step: `Loop de eerste kilometer rond de ${clock(split.middle)}. Versnel pas als je halverwege bent.`, done: evenRun });
  if (split?.kind === "fade") out.push({ key: "run_even", title: "Kies een tempo dat je volhoudt", href: `/activiteiten/${last!.id}`, why: `Op ${dateShort(last!.date)} zakte je tempo aan het eind van ${clock(split.middle)} naar ${per(split.last)}.`, step: `Loop de volgende keer vanaf het begin rond de ${clock(split.middle * 1.04)} per kilometer.`, done: evenRun });
  if (split?.kind === "fast_finish") out.push({ key: "run_even", title: "Loop het middenstuk iets sneller", href: `/activiteiten/${last!.id}`, why: `Op ${dateShort(last!.date)} liep je de laatste kilometer in ${clock(split.last)}, terwijl je ervoor rond de ${clock(split.middle)} zat. Mogelijk had je nog wat over.`, step: `Probeer op een dag dat je stevig wilt lopen het middenstuk rond de ${clock(split.middle * 0.96)} per kilometer.`, done: evenRun });

  // Korte blokken na je kracht en daarnaast één rustige loop per week. Wie geen cardio als weekdoel heeft, krijgt hier geen tip over.
  if (aims.cardio && rides.length >= 3) out.push({ key: "ride_harder", title: "Fiets na je kracht in korte blokken", href: "/sportschool/training", why: `Je laatste ${rides.length} ritten duurden gemiddeld ${Math.round(rides.reduce((n, a) => n + minutes(a), 0) / rides.length)} minuten. Afwisselen in tempo is een sterkere prikkel voor je conditie.`, step: BLOCKS });
  // Hoe vaak je loopt is nooit een tip: dat botst met rust nemen.
  if (aims.cardio && !runs.length) out.push({ key: "run_start", title: rides.length ? "Ga eens hardlopen in plaats van fietsen" : "Ga eens hardlopen", href: CARDIO, why: "Dat deed je de laatste zes weken niet. Je belast er je kuiten en je conditie anders mee.", step: "Begin op de loopband: wissel een kwartier lang één minuut hardlopen af met één minuut wandelen.", done: (day) => (day.runs.length ? "je ging hardlopen" : null) });
  if (runs.length >= 3) {
    const far = runs.flatMap((a) => (a.distanceM ? [a.distanceM] : [])), speed = steady(runs);
    if (far.length >= 3 && Math.max(...far) <= median(far) * 1.3) out.push({ key: "run_longer", title: "Maak één loopje langer", href: CARDIO, why: `Je loopjes zijn allemaal ongeveer ${km(median(far))}.`, step: `Loop er één van ${km(Math.max(...far) * 1.1)} en doe die rustiger dan je andere.`, done: (day) => { const m = Math.max(0, ...day.runs.map((a) => a.distanceM ?? 0)); return m >= Math.max(...far) * 1.05 ? `je liep ${km(m)}` : null; } });
    if (speed && !zones) out.push({ key: "run_easier", title: "Loop eens een stuk rustiger", href: CARDIO, why: "Je loopt bijna elke keer in hetzelfde tempo. Rustige loopjes geven je ruimte om vaker en langer te lopen.", step: "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt." });
    if (zones ? zones.hard < 0.1 : speed) out.push({ key: "run_harder", title: "Loop eens harder, in blokken", href: CARDIO, why: zones ? `In ${these} zat je hartslag maar ${Math.round(zones.hard * 100)}% van de tijd in een hoge zone. Van korte snelle stukken word je sneller.` : "Je loopt bijna elke keer in hetzelfde tempo. Van korte snelle stukken word je sneller.", step: "Loop tien minuten in. Doe dan zes keer één minuut hard en twee minuten rustig.", done: (day) => { const z = zoneShare(day.runs); return z && z.hard >= 0.15 ? `je zat ${Math.round(z.hard * 100)}% van je loop in een hoge zone` : null; } });
  }
  return out;
}

const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
/** Wat gewicht en vetpercentage samen over je training zeggen. Een weegschaal schat vet, dus alleen het verschil tussen twee keer twee weken telt. */
function bodyTip({ weights, tests, lifts, today, aims }: CoachData): SportTip | null {
  if (!lifts.some((l) => l.date > addDays(today, -28) && l.date <= today)) return null;
  const href = "/analyse?deel=gewicht", slope = weeklySlope(weights.filter((w) => w.date > addDays(today, -35))), kgNow = weights.at(-1)?.value;
  const weaker = strengthTrends(tests, today).filter((t) => t.change !== null), falls = weaker.length >= 2 && median(weaker.map((t) => t.change!)) < -SAME;
  if (slope && kgNow && slope.perWeek < -0.01 * kgNow && falls) return { key: "too_fast", title: "Blijf zwaar trainen nu je afvalt", href, why: "Je valt snel af en je kracht loopt terug.", step: "Houd je gewichten gelijk en haal liever een set weg. Val ook wat langzamer af." };
  const fat = weights.filter((w) => w.fat), now = fat.filter((w) => w.date > addDays(today, -14)), old = fat.filter((w) => w.date > addDays(today, -56) && w.date <= addDays(today, -28));
  if (now.length < 4 || old.length < 4) return null;
  const kilos = mean(now.map((w) => w.value)) - mean(old.map((w) => w.value)), pct = mean(now.map((w) => w.fat!)) - mean(old.map((w) => w.fat!));
  // Met een doel voor je lichaam telt wat er met spier en vet gebeurt, en niet of je zwaarder of lichter werd.
  if (aims.body.muscle !== null || aims.body.fat !== null || aims.body.weight !== null) {
    const keep = aims.body.muscle === null && aims.body.weight !== null;
    const lean = (xs: typeof weights) => { const m = xs.flatMap((w) => w.muscle ?? []); return m.length >= 4 ? mean(m) : null; }, a = lean(old), b = lean(now), muscle = a === null || b === null ? null : b - a;
    const one = (n: number) => dec(Math.abs(n)), fell = pct <= -0.5;
    if (muscle !== null && muscle <= -0.7) return { key: "too_fast", title: keep ? "Blijf zwaar trainen, zo verlies je vet en geen spier" : "Blijf zwaar trainen, je wilt spier erbij", href, why: `Je spiermassa daalde mogelijk ${one(muscle)} kg in ongeveer zes weken.`, step: keep ? "Houd je gewichten gelijk of iets zwaarder, en val wat langzamer af." : "Houd je gewichten gelijk of iets zwaarder, en sla geen eiwit over." };
    if (pct >= 1) return { key: "fat_gain", title: "Fiets of loop wat langer na je krachttraining", href, why: `Je vetpercentage steeg mogelijk ${one(pct)} punt, en je wilt minder vet.`, step: "Plak er een kwartier rustig fietsen of lopen aan vast." };
    if (fell && muscle !== null) return { key: "lean_gain", title: "Houd je krachttraining zo vast", href, why: `Je vetpercentage daalde mogelijk ${one(pct)} punt en je ${muscle >= 0.5 ? `kreeg er ${one(muscle)} kg spier bij` : "hield je spier"}.`, step: "Verhoog steeds één apparaat tegelijk, zodra je alle herhalingen haalt." };
    return null;
  }
  if (kilos < 0.5) return null;
  if (Math.abs(pct) < 1) return { key: "lean_gain", title: "Houd je krachttraining zo vast", href, why: `Je werd ongeveer ${kg(Math.round(kilos * 10) / 10)} zwaarder en je vetpercentage bleef ongeveer gelijk. Mogelijk is een deel daarvan spier.`, step: "Verhoog steeds één apparaat tegelijk, zodra je alle herhalingen haalt." };
  return pct >= 1 ? { key: "fat_gain", title: "Fiets of loop wat langer na je krachttraining", href, why: "Je werd zwaarder en je vetpercentage steeg mogelijk mee.", step: "Plak er een kwartier rustig fietsen of lopen aan vast." } : null;
}

/** Ineens veel meer hardlopen: de laatste week tegenover het weekgemiddelde van de vier weken ervoor. */
function tooMuch({ activities, today }: CoachData): SportTip | null {
  const runs = activities.filter((a) => a.category === "run" && a.distanceM && a.date <= today), sum = (from: number, to: number) => runs.filter((a) => a.date > addDays(today, -from) && a.date <= addDays(today, -to)).reduce((n, a) => n + a.distanceM!, 0);
  const now = sum(7, 0), before = sum(35, 7) / 4, weeks = [1, 2, 3, 4].filter((w) => sum(w * 7 + 7, w * 7) > 0).length;
  return weeks >= 3 && now > before * 1.5 && now - before > 3000 ? { key: "run_less", title: "Houd je volgende loop kort", href: CARDIO, why: `Je liep in zeven dagen ${km(now)}, tegenover gemiddeld ${km(before)} per week ervoor.`, step: "Loop de volgende keer hooguit de helft van je langste loop, in een rustig tempo." } : null;
}

/** Zoveel loops in een week, met hooguit één in de vier weken ervoor, is ineens veel: pezen en kuiten wennen langzamer dan je conditie. */
const COMEBACK = 3;
/** Wanneer je weer kunt lopen, en of je ineens veel meer liep dan je gewend was. Elk scherm en elke melding haalt de rust hier vandaan. Null zonder loop. */
export function runRest(d: CoachData): { from: string; sudden: boolean } | null {
  const days = [...new Set(d.activities.filter((a) => a.category === "run" && a.date <= d.today && a.durationS >= CARDIO_MIN_S).map((a) => a.date))].sort(), last = days.at(-1);
  if (!last) return null;
  const week = days.filter((x) => x > addDays(last, -7)).length, before = days.filter((x) => x > addDays(last, -35) && x <= addDays(last, -7)).length, sudden = (week >= COMEBACK && before <= 1) || !!tooMuch(asOf(d, last));
  return { from: addDays(last, sudden ? 3 : 2), sudden };
}

/** De laatste dag met een training of activiteit, tot en met vandaag. */
export const lastDay = (d: CoachData) => [...d.activities, ...d.lifts.filter((l) => !l.loose)].reduce((m, x) => (x.date > m && x.date <= d.today ? x.date : m), "");
/** De gegevens zoals ze aan het eind van die dag waren. */
export function asOf(d: CoachData, date: string): CoachData {
  const cut = <T extends { date: string }>(x: T[]) => x.filter((y) => y.date <= date);
  return { ...d, today: date, activities: cut(d.activities), lifts: cut(d.lifts), tests: cut(d.tests), weights: cut(d.weights), recovery: cut(d.recovery), protein: cut(d.protein) };
}
const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
/** Welke tips van de dag ervoor je op `date` opvolgde. */
export function followed(d: CoachData, date: string): SportTip[] {
  const before = asOf(d, addDays(date, -1)), on = <T extends { date: string }>(x: T[]) => x.filter((y) => y.date === date), acts = on(d.activities);
  const day: Day = { lifts: on(d.lifts), runs: acts.filter((a) => a.category === "run"), rides: acts.filter((a) => a.category === "ride") };
  // Ging je ineens veel meer lopen, dan is verder of harder lopen juist geen compliment waard.
  const much = !!tooMuch(asOf(d, date));
  return [...strengthTips(before), ...cardioTips(before)].filter((t) => !much || !["run_longer", "run_harder"].includes(t.key)).flatMap((t) => { const what = t.done?.(day); return what ? [{ key: `won:${t.key}`, title: `Goed bezig, ${what}`, why: `Dat was de tip "${t.title}".`, step: "Het advies voor je volgende keer houdt hier al rekening mee.", href: `/verslag?dag=${date}` }] : []; })
    .map((t) => ({ ...t, title: upper(t.title) }));
}
/** Waar je na een training op kunt letten: eerst wat bij die soort training hoort. */
export function tipsFor(d: CoachData, kind: "strength" | "run" | "ride" | "other"): SportTip[] {
  const more = tooMuch(d), body = bodyTip(d), rules = kind === "strength" ? [...strengthTips(d), ...(body ? [body] : [])] : [...(more ? [more] : []), ...cardioTips(d).filter((t) => !more || !t.key.startsWith("run_") || t.key === "run_easier")];
  return rules.map(plain).sort((a, b) => Number(b.key.startsWith(kind)) - Number(a.key.startsWith(kind)));
}
const plain = ({ key, title, why, step, href, machines }: Rule): SportTip => ({ key, title, why, step, href, ...(machines?.length ? { machines } : {}) });

/** Signalen van de coach waarbij zwaarder of langer trainen geen goed idee is. Eén los herstelsignaal is daar te zwak voor. */
export const rest = (i: Signal) => i.key === "load_total" || (i.key === "recovery_low" && i.confidence !== "low");

export const calmTip = (i: Signal): SportTip => ({ key: "calm", title: "Doe je volgende training rustiger", why: i.observation, step: "Haal er een set af of kies een lichter gewicht. Fiets of loop in een tempo waarin je makkelijk praat.", href: "/coach" });
