import { addDays, diffDays } from "./dates";
import { clock, dateShort, dec, kg, km } from "@/lib/format";
import { blockPlan, runWalk, steadyPlan, type Segment } from "./blocks";
import { zoneShare } from "./fitness";
import type { CoachData } from "./insights";
import { BLOCKS, calmTip, fit, heavier, judge, rest, runRest, tipsFor, type Signal, type SportTip } from "./sport-tip";
import { lastEasyPace, nextMinutes } from "./run-analysis";
import type { LooseExercise } from "./loose-sets";
import { fewer, muscleNames, setsPerTraining } from "./aims";
import { racePlan } from "./race-plan";
import { workSets } from "./strength";
import type { LiftSession, MuscleId } from "./types";
import { CARDIO_MIN_S } from "./week-goal";

export type Move = "lighter" | "heavier" | "more_sets" | "same";
const MOVE_LABEL: Record<Move, string> = { lighter: "Lichter", heavier: "Zwaarder", more_sets: "Extra set", same: "Zo laten" };
/** Hoe vaak je een apparaat vandaag doet, één set per keer. */
export type Times = 1 | 2 | 3;
/** `now` is wat je vandaag doet, `why` waarom. */
export type MachineAdvice = { id: string; name: string; times: Times; move: Move; /** Wat er verandert in een of twee woorden, of null als het zo kan blijven. */ label: string | null; now: string; /** Eén set in het kort: "10 × 47 kg". */ set: string; why: string; /** Kort, naast wat het nu is: "63 kg" en "was 68 kg". */ next?: { value: string; was: string } };
/** Een oefening buiten het rondje, die je zelf vastlegt. `advice` ontbreekt zolang je hem nog niet deed. */
export type Extra = { slug: string; name: string; times: Times; mine: LooseExercise | null; advice: MachineAdvice | null; /** Vandaag al zo vaak gedaan als het advies. */ done: boolean };
/** Waar je bent: voor of tijdens de training, of erna. Tijdens de training blijft de pagina staan zoals aan het begin. */
export type Phase = "round" | "after";
/**
 * `first` gaat over rust nemen en staat boven alles, `how` legt de aantallen uit. Is `roundDone` waar, dan gaan de apparaten over de
 * volgende keer. `extras` is het advies voor vandaag, `own` wat je er zelf bij doet.
 */
export type GymPlan = { first: SportTip | null; phase: Phase; roundDone: boolean; how: string; machines: MachineAdvice[]; extras: Extra[]; /** Wat je thuis doet, los van de gym. */ home: Extra[]; own: Extra[]; strength: SportTip[]; cardio: SportTip[]; /** Seconden gefietst in de gym vandaag, vanaf een kwartier. */ rode: number };

const CARDIO = "/analyse?deel=cardio";
/** De volgorde van het rondje langs de apparaten. Wat hier niet in staat, komt daarna. */
const ROUND = ["chest-press-machine", "leg-extension", "commit-seated-row", "leg-press", "commit-abdominal-crunch", "lat-pulldown", "seated-leg-curl", "commit-back-extension"];
/** Voor je schouders en armen als daar de nadruk op ligt, want die krijgen in het rondje alleen hulpwerk. Zonder die nadruk is het rondje genoeg. Deed je er zelf al een andere oefening voor, dan gaat die voor. `home` doe je thuis, met dumbbells. */
export const EXTRAS: { muscle: MuscleId; slug: string; name: string; home?: boolean }[] = [
  { muscle: "shoulders", slug: "shoulder-press-machine", name: "Shoulder press" }, { muscle: "biceps", slug: "dumbbell-curl", name: "Dumbbell curl", home: true }, { muscle: "triceps", slug: "dumbbell-triceps-extension", name: "Overhead triceps extension", home: true },
];
export const place = (id: string) => (ROUND.indexOf(id) + 1 || ROUND.length + 1);
/** Hiervan zijn je benen na een loop nog moe. */
const LEGS: MuscleId[] = ["quads", "hamstrings", "glutes", "calves"];
/** Zakken je herhalingen binnen drie of meer sets ver weg, dan voegt de laatste set weinig toe. */
function dropsOff(l: LiftSession | undefined) {
  const s = l ? workSets(l) : [], first = s[0], last = s.at(-1);
  return s.length >= 3 && first.weightKg === last!.weightKg && last!.reps <= first.reps * 0.6 ? { sets: s.length, first: first.reps, last: last!.reps } : null;
}

const roundHow = ({ focus }: CoachData["aims"]) => (focus.length ? `Doe eerst het hele rondje en daarna de apparaten met 2x nog een keer. Zo ligt de nadruk op je ${muscleNames(focus)}.` : "Doe het hele rondje twee keer.")
/** De laatste dag, tot en met `until`, waarop je echt het rondje deed. */
function lastRound(d: CoachData, until: string) {
  const by = new Map<string, Set<string>>();
  for (const l of d.lifts) if (ROUND.includes(l.exerciseSlug) && l.date <= until && workSets(l).length) by.set(l.date, (by.get(l.date) ?? new Set()).add(l.exerciseSlug));
  return [...by].filter(([, m]) => m.size >= 5).map(([date]) => date).sort().at(-1) ?? null;
}
/** Drie kwartier: COMMIT geeft een tweede set de tijd van de eerste, dus een tweede ronde is aan de tijden niet te zien. */
const DONE_MS = 45 * 60_000;
/** Kwam de laatste oefening van vandaag korter geleden, dan ben je mogelijk nog bezig. Je eigen sets zeggen dat niet. */
const trainingNow = (d: CoachData, now: number) => d.activities.some((a) => a.date === d.today && a.source === "commit" && !a.loose && Math.abs(now - Date.parse(a.startedAt) - a.durationS * 1000) < DONE_MS);
/** Rustig aan: alles één keer. Het rondje van vandaag telt hier niet mee. */
function pace(d: CoachData, tired: boolean): { easy: boolean; how: string } {
  const last = lastRound(d, addDays(d.today, -1)), ago = last ? diffDays(d.today, last) : null;
  if (tired) return { easy: true, how: "Je herstel vraagt om een lichte training, dus vandaag alles 1x." };
  if (ago === 1) return { easy: true, how: "Je trainde gisteren ook al kracht, dus vandaag alles 1x. Een dag wachten mag ook." };
  if (ago !== null && ago >= 21) return { easy: true, how: `Je laatste krachttraining is ${Math.floor(ago / 7)} weken geleden. Begin met alles 1x en bouw daarna weer op.` };
  return { easy: false, how: roundHow(d.aims) };
}
/** Twee sets gaan al een paar weken goed: vier keer op rij, over minstens twee weken. */
function settled(lifts: LiftSession[], today: string) {
  const l = [...lifts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  return l.length === 4 && l.every((x) => workSets(x).length >= 2) && diffDays(l[0].date, l[3].date) >= 14 && l[3].date > addDays(today, -42) && !dropsOff(l[0]);
}

/**
 * Wat je in de gym per apparaat doet, in de volgorde van het rondje, met daarna de oefeningen die je zelf vastlegt (`mine`).
 * Hoe vaak volgt uit de spier (`setsPerTraining`): 2x waar de nadruk ligt, 1x om de rest bij te houden. 3x kan alleen bij spieren met
 * de nadruk, en pas als 2x al een paar weken goed gaat.
 */
export function gymPlan(all: CoachData, signals: Signal[] = [], mine: LooseExercise[] = [], now = Date.now()): GymPlan {
  // COMMIT geeft al sets terug terwijl je nog bezig bent. Die tellen hier pas mee als je klaar bent, anders verandert het advies onderweg.
  const busy = trainingNow(all, now), d = busy ? { ...all, lifts: all.lifts.filter((l) => l.date < all.today || l.loose) } : all;
  const { focus } = d.aims, j = judge(d), calm = signals.find(rest), first = calm ? calmTip(calm) : null, roundDone = lastRound(d, d.today) === d.today, today = pace(d, !!first), own = new Set(mine.map((m) => m.exerciseId));
  // Na het rondje gaan de apparaten over de volgende keer, je eigen oefeningen nog steeds over vandaag.
  const later = roundDone ? { easy: false, how: roundHow(d.aims) } : today;
  // Van het rondje ook wat je een paar weken oversloeg.
  const skipped = [...j.by.values()].filter((h) => ROUND.includes(h[0].slug) && !j.all.includes(h)), known = [...j.all, ...skipped];
  // Liep je vandaag of gisteren, dan gaat er bij je benen niets omhoog. Na het rondje gaat het advies over een volgende keer, dus dan niet.
  const ran = roundDone ? undefined : d.activities.find((a) => a.category === "run" && a.durationS >= CARDIO_MIN_S && a.date <= d.today && a.date > addDays(d.today, -2));
  const advise = (h: (typeof known)[number]): MachineAdvice => {
    const t = h.at(-1)!, mineToo = own.has(t.id), { easy } = mineToo ? today : later, lifts = d.lifts.filter((l) => l.exerciseSlug === t.slug && (mineToo ? l.date < d.today : l.date <= d.today)), base = setsPerTraining(t.primary, focus), three = !easy && focus.includes(t.primary[0]) && settled(lifts, d.today), times: Times = easy ? 1 : three ? 3 : base;
    const heavy = j.heavy.find((x) => x.slug === t.slug), reps = mineToo ? t.reps : Math.min(t.reps, d.aims.maxReps);
    const as = (move: Move, now: string, why: string, value?: string, was = kg(t.weight), label = move === "same" ? null : MOVE_LABEL[move]): MachineAdvice => ({ id: t.slug, name: t.name[0].toUpperCase() + t.name.slice(1), times, move, label, now, set: value?.includes("×") ? value : `${heavy ? Math.min(heavy.goal, d.aims.maxReps) : reps} × ${value?.endsWith("kg") ? value : kg(t.weight)}`, why, ...(value && { next: { value, was: `was ${was}` } }) }), usual = `${reps} ${reps === 1 ? "herhaling" : "herhalingen"} met ${kg(t.weight)}`;
    const light = j.light.find((x) => x.slug === t.slug), back = j.back.find((x) => x.t.slug === t.slug), stuck = j.stuck.find((x) => x.slug === t.slug), weak = j.weak.find((x) => x.slug === t.slug);
    if (skipped.includes(h)) return as("same", usual, `Dit deed je al ${Math.floor(diffDays(d.today, t.date) / 7)} weken niet. Begin gerust iets lichter.`);
    if (heavy) return as("lighter", `${kg(heavy.next)} in plaats van ${kg(t.weight)}`, `Vorige keer haalde je ${t.reps} herhalingen, op je andere apparaten ongeveer ${heavy.goal}.`, kg(heavy.next));
    // Slecht hersteld: niets zwaarder of meer.
    if (first) return as("same", usual, "Vandaag liever niet zwaarder of meer.");
    if (ran && LEGS.includes(t.primary[0]) && (light || back || weak || stuck?.next.move === "heavier")) return as("same", usual, `Je liep ${ran.date === d.today ? "vandaag" : "gisteren"}, dus je benen zijn nog moe. Zwaarder komt de volgende keer.`);
    if (light) return as("heavier", `${kg(heavier(t))} in plaats van ${kg(t.weight)}`, `Je haalde ${light.times} keer op rij al je herhalingen.`, kg(heavier(t)));
    if (back) return as("heavier", `${kg(fit((back.b.weight + t.weight) / 2, t))} in plaats van ${kg(t.weight)}`, `Op ${dateShort(back.b.date)} deed je ${back.b.reps} keer ${kg(back.b.weight)}. Had je een reden om te verlagen, laat het dan zo.`, kg(fit((back.b.weight + t.weight) / 2, t)));
    if (weak) return as(easy ? "same" : "more_sets", usual, `Je deed er meestal één set en je krachtmeting ging van ${kg(weak.from!.value)} naar ${kg(weak.now)}.`, easy ? undefined : `${times}x`, "1x");
    if (three) return as("same", usual, "Twee sets gaan al een paar weken goed. Lukt de derde niet helemaal, dan is dat prima.");
    const drop = dropsOff(lifts.sort((a, b) => a.date.localeCompare(b.date)).at(-1));
    if (drop) return as("same", usual, `Bij ${drop.sets} sets zakte je van ${drop.first} naar ${drop.last} herhalingen. Minder sets is hier genoeg.`);
    if (stuck) {
      const { move, weight, reps: n, build } = stuck.next, still = `Je kracht staat hier ${stuck.stalledWeeks} weken stil.`, was = `${t.reps} × ${kg(t.weight)}`;
      return build ? as(move, `${n} herhalingen met ${kg(weight)}`, "Bouw rustig weer op, elke training een klein stapje.", `${n} × ${kg(weight)}`, was)
        : move === "lighter" ? as(move, `${n} herhalingen met ${kg(weight)}`, `${still} Ga daarna elke training een klein stapje omhoog.`, `${n} × ${kg(weight)}`, was)
        : as(move, `${fewer(d.aims.maxReps).text} herhalingen met ${kg(weight)}`, `${still} Minder herhalingen met meer gewicht geeft een nieuwe prikkel.`, `${n} × ${kg(weight)}`, was, `Zwaarder, ${n} keer`);
    }
    return as("same", usual, t.reps < t.target ? `Haal eerst ${t.target} herhalingen, dan kan het zwaarder.` : "Haal je dit nog een paar keer, dan kan het zwaarder.");
  };
  const machines = known.filter((h) => !own.has(h.at(-1)!.id)).map(advise).sort((a, b) => place(a.id) - place(b.id) || a.name.localeCompare(b.name));
  // Je eigen oefeningen, per spier de laatst gedane vooraan. Zonder eigen oefening staat er een voorstel, tenzij EGYM die spier al heeft.
  const ours = mine.map((m): Extra & { muscle?: MuscleId } => { const h = known.find((x) => x.at(-1)!.id === m.exerciseId), l = d.lifts.find((x) => x.exerciseId === m.exerciseId), advice = h ? advise(h) : null, primary = l?.primary ?? []; return { slug: l?.exerciseSlug ?? "", name: m.name, times: advice?.times ?? (today.easy ? 1 : setsPerTraining(primary, focus)), mine: m, /* Na je eerste set van vandaag gaat dit advies al over de volgende keer. */ advice: m.today.length ? null : advice, done: false, muscle: primary[0] }; });
  const egym = new Set(j.all.filter((h) => !own.has(h.at(-1)!.id)).map((h) => h.at(-1)!.primary[0])), chosen = new Set<Extra>();
  const wanted = (home: boolean) => EXTRAS.filter((e) => !!e.home === home && focus.includes(e.muscle)).flatMap((e): Extra[] => { const m = ours.find((x) => x.muscle === e.muscle && (!e.home || x.mine?.home)); if (m) chosen.add(m); return m ? [m] : egym.has(e.muscle) ? [] : [{ slug: e.slug, name: e.name, times: today.easy ? 1 : 2, mine: null, advice: null, done: false }]; });
  const tidy = ({ slug, name, times, mine, advice }: Extra): Extra => ({ slug, name, times, mine, advice, done: (mine?.today.length ?? 0) >= times }), extras = wanted(false).map(tidy), home = wanted(true).map(tidy), extra = ours.filter((x) => !chosen.has(x)).map(tidy);
  // Je eigen sets doe je ook tussendoor, dus die zetten de pagina niet om.
  const phase: Phase = roundDone ? "after" : "round";
  // Hoeveel sets per spier staat al bij de apparaten, dus hier alleen wat daar nog bij komt.
  const general = tipsFor(d, "strength").filter((t) => ["too_fast", "lean_gain", "fat_gain"].includes(t.key) || (!first && (t.key === "reps" || (t.key.startsWith("add:") && !EXTRAS.some((e) => t.key === `add:${e.muscle}`)))));
  // Na de kracht, in dezelfde keer: korte blokken voor je conditie. Bij slecht herstel alleen rustig.
  const cardio: SportTip = first
    ? { key: "ride_easy", title: "Fiets een kwartier in een rustig tempo", why: "Doe het na je kracht en laat de blokken vandaag zitten.", step: "Je moet er hele zinnen bij kunnen praten.", href: CARDIO }
    : { key: "ride_blocks", title: "Fiets na je kracht in korte blokken", why: "Dit verbetert je conditie in weinig tijd. Doe het na de apparaten, dan zijn je benen daar nog fris voor.", step: `${BLOCKS} Gaat dat goed, doe er dan de volgende keer acht.`, href: CARDIO };
  return { first, phase, roundDone, how: later.how, machines, extras, home, own: extra, strength: general, cardio: [cardio], rode: d.activities.filter((a) => a.date === d.today && a.source === "commit" && a.category === "ride" && a.durationS >= CARDIO_MIN_S).reduce((n, a) => n + a.durationS, 0) };
}

export type RunPlan = { /** Vanaf welke dag, zolang je nog rust nodig hebt. */ from: string | null; first: SportTip | null; today: SportTip; later: SportTip[]; last: { date: string; text: string } | null; limit: number | null; /** De loop van vandaag als tijdlijn. */ shape: Segment[]; /** Kort, zoals "40 min". */ length: string; /** Je rustige tempo in seconden per kilometer, als dat uit een loop te halen was. */ pace: number | null; /** Gemiddelde hartslag van je laatste loop, om naast `limit` te zetten. */ lastHr: number | null };
/**
 * Eén stevige cardiotraining per week. Dat zijn de blokken op de fiets na kracht, dus een loop is dan rustig. Movara ziet in de
 * gym alleen hoe lang je fietste, daarom telt een kwartier fietsen als de blokken. Een loop met vijf minuten zwaar telt ook.
 */
function hardDone(d: CoachData): "ride" | "run" | null {
  const week = d.activities.filter((a) => a.date > addDays(d.today, -7) && a.date <= d.today);
  if (week.some((a) => a.source === "commit" && a.category === "ride" && a.durationS >= CARDIO_MIN_S)) return "ride";
  return week.some((a) => a.category === "run" && a.hrZones && a.hrZones.seconds[3] + a.hrZones.seconds[4] >= 300) ? "run" : null;
}

/** Zolang je vet omlaag moet, mag een rustige loop doorgroeien tot een uur: langer lopen verbruikt meer, en rustig kost het weinig herstel. */
const LONG_RUN = 60;
/** Liep je ineens veel meer, dan wordt de volgende loop niet langer dan dit. */
const SUDDEN_MAX = 40;
/** Je vetdoel, zolang je er nog boven zit. Zonder meting gaan we ervan uit dat het nog niet gehaald is. */
const fatToGo = ({ aims, weights }: CoachData) => { const now = weights.flatMap((w) => w.fat ?? []).at(-1); return aims.body.fat !== null && (now ?? Infinity) > aims.body.fat ? aims.body.fat : null; };

/** Eén advies voor de loop van vandaag. Met een vetdoel waar je nog niet bent is dat altijd rustig en steeds iets langer; de blokken doe je op de fiets. De andere tips passen daar vaak niet bij, zoals rustiger en harder, en zijn voor een andere keer. */
export function runPlan(d: CoachData, signals: Signal[] = []): RunPlan {
  if (d.aims.race) return racePlan(d, d.aims.race, signals);
  const calm = signals.find(rest), first = calm ? calmTip(calm) : null, runs = d.activities.filter((a) => a.category === "run" && a.date <= d.today).sort((a, b) => b.startedAt.localeCompare(a.startedAt)), l = runs[0];
  const all = tipsFor(d, "run").filter((t) => t.key.startsWith("run_")), limit = d.easyHr ? d.easyHr - 1 : zoneShare(runs.slice(0, 5))?.easy ?? null, near = l && diffDays(d.today, l.date) < 42;
  const start: SportTip = { key: "run_start", title: "Begin rustig", why: runs.length ? "Je laatste loop is een tijd geleden." : "Je hebt nog geen loop in Movara staan.", step: "Wissel een kwartier lang één minuut hardlopen af met één minuut wandelen.", href: CARDIO };
  const fat = fatToGo(d), hard = hardDone(d), legs = runRest(d), grown = nextMinutes(l, fat === null ? undefined : LONG_RUN), far = first ? { minutes: 30, longer: false } : legs?.sudden ? { minutes: Math.min(SUDDEN_MAX, grown.longer ? grown.minutes - 5 : grown.minutes), longer: false } : grown, easyAt = lastEasyPace(d.activities, d.today, d.easyHr);
  const easy: SportTip = { key: "run_easier", title: `Loop ${far.minutes} minuten rustig`, why: `${far.longer ? "Je hield je laatste loop goed vol, dus er kan vijf minuten bij. " : ""}${first ? "Je herstel vraagt om een lichte training. Korter mag ook." : all.find((t) => t.key === "run_easier")?.why ?? `${hard === "ride" ? "Je fietste deze week al stevig in de gym. " : hard === "run" ? "Je liep deze week al een keer stevig. " : ""}${fat === null ? "Rustig lopen is de basis van een betere conditie." : "Rustig lopen houd je langer vol."}`}${fat === null || first ? "" : ` Hoe langer je loopt, hoe meer je verbruikt, en dat helpt bij je doel van ${dec(fat)}% vet.`}`, step: limit ? `${easyAt ? `Loop rond ${clock(easyAt)} per kilometer. ` : ""}Blijf onder de ${limit + 1} slagen per minuut. Wandel gerust een stukje als je hartslag te hoog wordt.` : "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt.", href: CARDIO };
  const blocks: SportTip = { key: "run_blocks", title: "Loop in korte blokken", why: "Je deed de blokken op de fiets de laatste 7 dagen niet. Zo pak je de stevige training van de week alsnog mee.", step: "Loop 10 minuten rustig in. Loop dan 6 keer 1 minuut hard, met steeds 2 minuten rustig ertussen. Hard is zo snel dat je nog maar een paar woorden kunt zeggen.", href: CARDIO };
  const less = all.find((t) => t.key === "run_less"), today = less ?? (!near ? start : first || hard || fat !== null ? easy : blocks), later = first || less ? [] : all.filter((t) => !["run_easier", "run_start", ...(legs?.sudden ? ["run_longer", "run_harder"] : []), ...(today === blocks || fat !== null ? ["run_harder"] : [])].includes(t.key));
  const pace = l?.distanceM ? `${km(l.distanceM)}, ${clock(l.durationS / (l.distanceM / 1000))} per kilometer` : l ? `${Math.round(l.durationS / 60)} minuten` : "";
  const shape = today.key === "run_start" ? runWalk() : today === blocks ? blockPlan(6, 10) : steadyPlan(less ? 20 : far.minutes), length = today.key === "run_start" ? "15 min" : today === blocks ? "30 min" : less ? "Kort" : `${far.minutes} min`;
  return { from: legs && legs.from > d.today ? legs.from : null, first, today, later, shape, length, pace: easyAt, lastHr: l?.avgHr ?? null, last: l ? { date: l.date, text: `${pace}${l.avgHr ? `, hartslag gemiddeld ${l.avgHr}` : ""}` } : null, limit };
}
