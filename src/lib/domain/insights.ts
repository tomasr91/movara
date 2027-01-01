import { clock } from "@/lib/format";
import { inMonth, inWeek, totals } from "./activity-stats";
import { movingAverage, weeklySlope, weightVerdict, type DayValue } from "./body";
import { addDays, addMonths, daysInMonth, monthStart, weekStart } from "./dates";
import { enoughSets, enoughText, growing, setsPerTraining, type Aims } from "./aims";
import { kmh, raceView } from "./race";
import { performance, progress, stagnation, weeklyMuscleSets } from "./strength";
import { effort, SAME, strengthTrends, type StrengthTest, type StrengthTrend } from "./strength-tests";
import { GOAL_LABEL, MUSCLE_IDS, MUSCLE_LABEL, type ActivityRow, type Goal, type LiftSession } from "./types";

export type CoachData = {
  today: string; goal: Goal;
  /** Je eigen grens voor rustig lopen: onder deze hartslag. */
  /** Je doelen. Alle adviezen gaan hiervan uit. */
  aims: Aims;
  easyHr?: number | null;
  /** Uit: de app houdt geen voeding bij, dus een advies gaat daar ook niet over. */ food?: boolean;
  /** Uit: geen eigen voorstellen voor oefeningen buiten het rondje. */ extras?: boolean;
  activities: ActivityRow[]; lifts: LiftSession[]; tests: StrengthTest[];
  protein: { date: string; grams: number; goal: number }[];
  proteinGoal: number;
  /** `fat` is het vetpercentage, als de weegschaal dat gaf. */
  weights: (DayValue & { fat?: number | null; /** Spier in kg. */ muscle?: number | null })[];
  recovery: { date: string; fatigue: number | null; soreness: number | null; recovery: number | null; restingHr: number | null; hrvMs: number | null }[];
};

type Confidence = "low" | "medium" | "high";
type Topic = "kracht" | "spieren" | "voeding" | "gewicht" | "herstel" | "belasting" | "conditie" | "frequentie";
type Insight = {
  key: string; tone: "attention" | "positive" | "neutral"; priority: number; topic: Topic;
  title: string; observation: string; evidence: { label: string; value: string }[];
  cause: string; confidence: Confidence; confidenceReason: string; nextStep: string; metric: string | null;
};

const n1 = (n: number, d = 1) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: d }).format(n);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`);

export function liftsByExercise(lifts: LiftSession[]) {
  const map = new Map<string, LiftSession[]>();
  for (const l of [...lifts].sort((a, b) => a.date.localeCompare(b.date) || a.workoutId.localeCompare(b.workoutId))) {
    (map.get(l.exerciseId) ?? map.set(l.exerciseId, []).get(l.exerciseId)!).push(l);
  }
  return map;
}
const unit = (l: LiftSession) => (l.bodyweight ? "herh." : "kg");

/* ------------------------------------------------------------------ Regels */

/** Oefeningen met krachtmetingen volgen we daarop, en niet op hun sets. */
const untested = (d: CoachData) => { const ids = new Set(d.tests.map((t) => t.exerciseId)); return [...liftsByExercise(d.lifts).values()].filter((h) => !ids.has(h[0].exerciseId)); };

/** Eén signaal voor alle apparaten samen, met het apparaat voorop dat het langst stilstaat. */
function testStall(d: CoachData): Insight | null {
  const all = strengthTrends(d.tests, d.today).filter((t): t is StrengthTrend & { stalledWeeks: number } => t.stalledWeeks !== null).sort((a, b) => b.stalledWeeks - a.stalledWeeks || (a.change ?? 0) - (b.change ?? 0)), t = all[0];
  if (!t) return null;
  const was = effort(d.lifts, t.id, t.best.date), now = effort(d.lifts, t.id, d.today), fewerSets = now.sets > 0 && was.sets - now.sets >= 0.5, fewer = now.sessions < was.sessions * 0.75;
  const keep = setsPerTraining(d.lifts.find((l) => l.exerciseId === t.id)?.primary ?? [], d.aims.focus) === 1;
  const less = [fewer && `trainde je dit apparaat ${was.sessions} keer, nu ${now.sessions} keer`, fewerSets && `deed je gemiddeld ${n1(was.sets)} sets per keer, nu ${n1(now.sets)}`].filter((x): x is string => !!x);
  return {
    key: `teststall:${t.slug}`, tone: "attention", priority: 80 + Math.min(t.stalledWeeks, 8), topic: "kracht", title: `${t.name} staat ${t.stalledWeeks} weken stil`,
    observation: `Je beste krachtmeting was ${n1(t.best.value)} kg, ${t.stalledWeeks} weken geleden. De laatste was ${n1(t.now)} kg.`,
    evidence: all.slice(0, 4).map((x) => ({ label: x.name, value: `${n1(x.now)} kg, beste ${n1(x.best.value)} kg` })),
    cause: less.length ? `Mogelijk krijgt de spier minder prikkel. In de vier weken tot je beste meting ${less.join(", en ")}.` : "Mogelijk is de prikkel al een tijd hetzelfde. Een meting schommelt ook van dag tot dag.",
    confidence: t.points.length >= 6 ? "high" : "medium", confidenceReason: `Gebaseerd op ${t.points.length} krachtmetingen van EGYM op dit apparaat.`,
    nextStep: keep ? now.sessions < 8 ? "Train dit apparaat de komende vier weken twee keer per week." : "Zet het gewicht de komende vier weken een kleine stap hoger. Eén set per keer is hier genoeg."
      : now.sets > 0 && now.sets < 1.5 ? "Doe de komende vier weken twee sets op dit apparaat in plaats van één."
      : now.sessions < 8 ? "Train dit apparaat de komende vier weken twee keer per week." : "Doe de komende vier weken een extra set op dit apparaat, of zet het gewicht een kleine stap hoger.",
    metric: `test:${t.slug}`,
  };
}
function testGain(d: CoachData): Insight | null {
  const t = strengthTrends(d.tests, d.today).find((x) => x.stalledWeeks === null && x.change !== null && x.change >= SAME);
  if (!t?.from) return null;
  return {
    key: `testgain:${t.slug}`, tone: "positive", priority: 36, topic: "kracht", title: `${t.name} gaat vooruit`,
    observation: `Je krachtmeting ging van ${n1(t.from.value)} naar ${n1(t.now)} kg in ongeveer ${Math.round((Date.parse(t.date) - Date.parse(t.from.date)) / 604_800_000)} weken.`,
    evidence: [{ label: "Vooruitgang", value: `+${n1(t.change! * 100, 0)}%` }, { label: "Metingen", value: String(t.points.length) }],
    cause: "Je traint dit apparaat regelmatig.", confidence: t.points.length >= 6 ? "high" : "medium", confidenceReason: `Gebaseerd op ${t.points.length} krachtmetingen van EGYM. Een meting schommelt enkele procenten.`,
    nextStep: "Ga zo door.", metric: `test:${t.slug}`,
  };
}

function stalls(d: CoachData): Insight[] {
  const out: Insight[] = [];
  for (const h of untested(d)) {
    const l = h.at(-1)!;
    if (l.date < addDays(d.today, -21)) continue;
    const s = stagnation(h);
    if (!s?.stalled) continue;
    const weeks = Math.floor(s.days / 7);
    const recent = d.protein.filter((p) => p.date > addDays(d.today, -14));
    const proteinLow = recent.length >= 5 && avg(recent.map((p) => p.grams / p.goal))! < 0.9;
    const causes = [proteinLow && "je eiwitinname, die onder je doel ligt"].filter((x): x is string => !!x);
    out.push({
      key: `stall:${l.exerciseSlug}`, tone: "attention", priority: (l.compound ? 80 : 60) + Math.min(weeks, 8), topic: "kracht",
      title: `${l.exerciseName} staat ${weeks} weken stil`,
      observation: `Sinds ${weeks} weken is er geen betere prestatie bij ${l.exerciseName}, terwijl je er wel ${s.sinceBest} keer op trainde.`,
      evidence: [
        { label: l.bodyweight ? "Beste herhalingen" : "Beste geschatte 1RM", value: `${n1(s.best)} ${unit(l)}` },
        { label: "Trainingen sindsdien", value: String(s.sinceBest) },
        ...(performance(l) === null ? [] : [{ label: "Laatste keer", value: `${n1(performance(l)!)} ${unit(l)}` }]),
      ],
      cause: causes.length ? `Mogelijk speelt ${list(causes)} mee. Ook steeds hetzelfde gewicht en dezelfde rep-range geeft op den duur minder prikkel.`
        : "Mogelijk geeft hetzelfde gewicht in dezelfde rep-range te weinig nieuwe prikkel, of is de vermoeidheid te hoog om vooruitgang te laten zien.",
      confidence: s.sinceBest >= 6 ? "high" : "medium", confidenceReason: `Gebaseerd op ${s.sessions} trainingen van deze oefening.`,
      nextStep: l.bodyweight ? "Voeg drie weken lang één set toe, of maak de oefening zwaarder met extra gewicht."
        : `Doe één week met ongeveer 10% minder gewicht. Werk daarna drie weken in een lagere rep-range, bijvoorbeeld 5 tot 8.`,
      metric: `e1rm:${l.exerciseSlug}`,
    });
  }
  return out.sort((a, b) => b.priority - a.priority);
}

function protein(d: CoachData): Insight | null {
  const days = d.protein.filter((p) => p.date > addDays(d.today, -15) && p.date < d.today);
  if (days.length < 5) return null;
  const mean = avg(days.map((p) => p.grams))!, goal = avg(days.map((p) => p.goal))!, hit = days.filter((p) => p.grams >= p.goal).length;
  const base = {
    topic: "voeding" as const,
    evidence: [
      { label: "Gemiddeld per dag", value: `${Math.round(mean)} g` }, { label: "Doel", value: `${Math.round(goal)} g` },
      { label: "Doel gehaald", value: `${hit} van ${days.length} dagen` },
    ],
    confidence: (days.length >= 11 ? "high" : "medium") as Confidence, confidenceReason: `Je registreerde ${days.length} van de laatste 14 dagen.`, metric: "protein_avg",
  };
  const gap = Math.round(goal - mean);
  if (mean < goal * 0.9) return {
    ...base, key: "protein_low", tone: "attention", priority: d.goal === "endurance" ? 55 : 85,
    title: `Je zit gemiddeld ${gap} g onder je eiwitdoel`,
    observation: `De afgelopen twee weken at je gemiddeld ${Math.round(mean)} g eiwit per dag, terwijl je doel ${Math.round(goal)} g is.`,
    cause: "Meestal is één eiwitarme maaltijd de oorzaak. Vergeten registraties kunnen het gemiddelde ook drukken.",
    nextStep: gap <= 30 ? `Voeg één vast moment toe met ongeveer ${Math.ceil(gap / 5) * 5} g eiwit, bijvoorbeeld een schaal magere kwark.`
      : `Verdeel het gat van ${gap} g over twee vaste momenten, bijvoorbeeld kwark bij het ontbijt en een shake na het trainen.`,
  };
  if (mean >= goal * 0.97) return {
    ...base, key: "protein_ok", tone: "positive", priority: 25, title: "Je eiwitinname is op orde",
    observation: `Je haalt gemiddeld ${Math.round(mean)} g per dag en zit daarmee op je doel.`,
    cause: "Je vaste maaltijden dekken je behoefte.", nextStep: "Houd dit vast. Meer eiwit levert vanaf hier waarschijnlijk weinig extra op.",
  };
  return null;
}

function muscles(d: CoachData): Insight | null {
  const end = weekStart(d.today), recent = d.lifts.filter((l) => l.date >= addDays(end, -28) && l.date < end);
  const sessions = new Set(recent.filter((l) => !l.loose).map((l) => l.workoutId)).size;
  if (sessions < 4) return null;
  const w = weeklyMuscleSets(d.lifts, d.today, 4);
  const behind = MUSCLE_IDS.filter((m) => w[m].sets < enoughSets(m, d.aims.focus)).sort((a, b) => +growing(d.aims.focus).includes(b) - +growing(d.aims.focus).includes(a) || w[a].sets - w[b].sets).slice(0, 3);
  if (!behind.length) return null;
  const names = behind.map((m) => MUSCLE_LABEL[m].toLowerCase());
  return {
    key: `muscles:${behind[0]}`, tone: "attention", priority: 62, topic: "spieren",
    title: `${names.length === 1 ? `${MUSCLE_LABEL[behind[0]]} krijgt` : `${list(names).replace(/^./, (c) => c.toUpperCase())} krijgen`} weinig sets`,
    observation: `In de laatste vier volledige weken bleef het aantal sets voor ${list(names)} onder wat genoeg is: ${enoughText(d.aims.focus)} per week.`,
    evidence: behind.map((m) => ({ label: MUSCLE_LABEL[m], value: `${n1(w[m].sets)} van ${enoughSets(m, d.aims.focus)} sets per week` })),
    cause: "Je trainingen bevatten er weinig directe oefeningen voor, of die oefeningen vallen vaker af.",
    confidence: sessions >= 8 ? "high" : "medium", confidenceReason: `Gebaseerd op ${sessions} trainingen in vier weken. Secundaire spiergroepen tellen voor een halve set.`,
    nextStep: `Doe twee keer per week ${enoughSets(behind[0], d.aims.focus) > 2 ? "2 sets" : "1 set"} speciaal voor ${names[0]}.`, metric: `sets:${behind[0]}`,
  };
}

function weight(d: CoachData): Insight | null {
  // Met een doel voor spier of vet zegt je gewicht op zich niets: dat kan gelijk blijven terwijl het goed gaat.
  if (d.aims.body.muscle !== null || d.aims.body.fat !== null) return null;
  const pts = d.weights.filter((w) => w.date > addDays(d.today, -35));
  const s = weeklySlope(pts);
  if (!s) return null;
  const cur = movingAverage(pts).at(-1)!.value, v = weightVerdict(d.goal, cur, s.perWeek);
  if (!v) return null;
  const change = `${s.perWeek >= 0 ? "+" : "−"}${n1(Math.abs(s.perWeek), 2)} kg per week`;
  const base = {
    topic: "gewicht" as const,
    evidence: [{ label: "Trend", value: change }, { label: "Gemiddelde laatste 7 dagen", value: `${n1(cur)} kg` }, { label: "Doel", value: GOAL_LABEL[d.goal] }],
    confidence: (s.n >= 12 ? "high" : s.n >= 8 ? "medium" : "low") as Confidence,
    confidenceReason: `Gebaseerd op ${s.n} wegingen in ${s.days} dagen. Vocht en maaginhoud geven dagelijks ruis.`, metric: "weight_slope",
  };
  if (v === "ok" && d.food === false) return { ...base, key: "weight_ok", tone: "positive", priority: 40, title: "Je gewicht gaat de goede kant op", observation: `Je gewicht beweegt met ${change}.`, cause: "Je verbruikt ongeveer wat bij je doel past.", nextStep: "Ga zo door en kijk over vier weken opnieuw." };
  if (v === "ok") return {
    ...base, key: "weight_ok", tone: "positive", priority: 22, title: "Je gewichtstrend past bij je doel",
    observation: `Je gewicht beweegt met ${change}.`, cause: "Je energie-inname sluit aan bij je doel.", nextStep: "Houd je voeding zoals hij is en kijk over vier weken opnieuw.",
  };
  const flat = Math.abs(s.perWeek) < cur * 0.001, less = v === "above";
  const active = d.food === false && { cause: less ? "Je verbruikt op dit moment niet meer dan je binnenkrijgt." : "Je verbruikt veel meer dan je binnenkrijgt. Dan verlies je mogelijk ook spier.", nextStep: less ? "Maak je rustige loop steeds iets langer, of wandel er twee keer per week een half uur bij. Kijk over drie weken opnieuw." : "Eet rond je trainingen iets meer en kijk over twee weken opnieuw." };
  return {
    ...base, key: `weight_${v}`, tone: "attention", priority: 70,
    title: flat ? "Je gewicht beweegt niet" : less ? "Je gewicht stijgt sneller dan bij je doel past" : "Je gewicht daalt sneller dan bij je doel past",
    observation: `Je doel is ${GOAL_LABEL[d.goal].toLowerCase()}, maar je gewicht verandert met ${change}.`,
    cause: less ? "Je eet waarschijnlijk meer energie dan dit doel vraagt." : "Je eet waarschijnlijk minder energie dan dit doel vraagt.",
    nextStep: less ? "Eet ongeveer 200 kcal per dag minder, met hetzelfde eiwit, en beoordeel na drie weken." : "Eet ongeveer 200 kcal per dag extra, vooral rond je training, en beoordeel na drie weken.", ...active,
  };
}

function loadSpike(d: CoachData): Insight | null {
  const last = totals(d.activities.filter((a) => a.date > addDays(d.today, -7) && a.date <= d.today));
  const before = d.activities.filter((a) => a.date > addDays(d.today, -35) && a.date <= addDays(d.today, -7));
  if (new Set(before.map((a) => weekStart(a.date))).size < 3) return null;
  const prev = totals(before);
  const runNow = last.byCategory.run.meters / 1000, runAvg = prev.byCategory.run.meters / 4000;
  if (runAvg >= 5 && runNow > runAvg * 1.5 && runNow - runAvg >= 5) return {
    key: "load_run", tone: "attention", priority: 75, topic: "belasting", title: "Je loopt ineens veel meer kilometers",
    observation: `De afgelopen 7 dagen liep je ${n1(runNow)} km, tegenover gemiddeld ${n1(runAvg)} km per week in de vier weken ervoor.`,
    evidence: [{ label: "Laatste 7 dagen", value: `${n1(runNow)} km` }, { label: "Gemiddelde ervoor", value: `${n1(runAvg)} km` }, { label: "Toename", value: `${Math.round((runNow / runAvg - 1) * 100)}%` }],
    cause: "Een extra of langere loop dan je gewend bent.", confidence: "medium", confidenceReason: "De toename is gemeten. Hoe goed je die verdraagt verschilt per persoon.",
    nextStep: `Houd volgende week ongeveer ${Math.round(runAvg * 1.2)} km aan en maak minstens de helft rustig.`, metric: "run_km",
  };
  const now = last.seconds / 3600, avgH = prev.seconds / 4 / 3600;
  if (avgH >= 2 && now > avgH * 1.5 && now - avgH >= 2) return {
    key: "load_total", tone: "attention", priority: 66, topic: "belasting", title: "Je trainingsbelasting stijgt snel",
    observation: `Je was de afgelopen 7 dagen ${n1(now)} uur actief, tegenover gemiddeld ${n1(avgH)} uur per week.`,
    evidence: [{ label: "Laatste 7 dagen", value: `${n1(now)} u` }, { label: "Gemiddelde ervoor", value: `${n1(avgH)} u` }],
    cause: "Meer of langere activiteiten dan je gewend bent.", confidence: "medium", confidenceReason: "Actieve tijd zegt niets over intensiteit; een lange wandeling weegt minder dan een zware training.",
    nextStep: "Plan de komende week één extra rustdag en let op spierpijn.", metric: null,
  };
  return null;
}

function recovery(d: CoachData): Insight | null {
  const scores = d.recovery.filter((r) => r.date > addDays(d.today, -7));
  const feel = avg(scores.map((r) => r.recovery).filter((x): x is number => x !== null));
  const hrNow = avg(scores.map((r) => r.restingHr).filter((x): x is number => x !== null));
  const hrBase = d.recovery.filter((r) => r.date <= addDays(d.today, -7) && r.date > addDays(d.today, -42)).map((r) => r.restingHr).filter((x): x is number => x !== null);
  const signals: { label: string; value: string }[] = [];
  if (scores.length >= 3 && feel !== null && feel <= 2.5) signals.push({ label: "Ervaren herstel", value: `${n1(feel)} van 5` });
  if (hrNow !== null && hrBase.length >= 7 && hrNow - avg(hrBase)! >= 5) signals.push({ label: "Rusthartslag", value: `${Math.round(hrNow)}, normaal ${Math.round(avg(hrBase)!)}` });
  if (!signals.length) return null;
  return {
    key: "recovery_low", tone: "attention", priority: 58 + signals.length * 10, topic: "herstel",
    title: signals.length > 1 ? "Meerdere signalen wijzen op matig herstel" : "Je herstel blijft achter",
    observation: "Je herstelgegevens van deze week liggen lager dan wenselijk is naast je training.", evidence: signals,
    cause: "Een drukke periode of meer training dan je gewend bent.",
    confidence: signals.length > 1 ? "medium" : "low", confidenceReason: "Dit zijn aanwijzingen op basis van eigen registraties, geen medische beoordeling.",
    nextStep: "Plan deze week een extra rustdag en houd je trainingen licht tot je je weer hersteld voelt.", metric: null,
  };
}

function strengthFrequency(d: CoachData): Insight | null {
  if (d.goal === "endurance") return null;
  const end = weekStart(d.today), s = d.activities.filter((a) => a.category === "strength" && a.date < end);
  const recent = s.filter((a) => a.date >= addDays(end, -14)).length / 2;
  const older = s.filter((a) => a.date < addDays(end, -14) && a.date >= addDays(end, -56)).length / 6;
  if (older < 1.5 || recent > older * 0.6) return null;
  return {
    key: "strength_drop", tone: "attention", priority: 72, topic: "frequentie", title: "Je traint minder vaak kracht dan voorheen",
    observation: `De laatste twee weken deed je gemiddeld ${n1(recent)} krachttrainingen per week. In de zes weken ervoor waren dat er ${n1(older)}.`,
    evidence: [{ label: "Laatste 2 weken", value: `${n1(recent)} per week` }, { label: "6 weken ervoor", value: `${n1(older)} per week` }],
    cause: "Drukte, vakantie of trainingen die niet zijn geregistreerd.", confidence: "high", confidenceReason: "Dit is een directe telling van je geregistreerde trainingen.",
    nextStep: "Kies twee vaste trainingsdagen in de week en begin met de kortste training.", metric: "strength_per_week",
  };
}

function runVersusStrength(d: CoachData): Insight | null {
  if (d.goal !== "muscle" && d.goal !== "strength") return null;
  const t = totals(d.activities.filter((a) => a.date > addDays(d.today, -28)));
  const run = t.byCategory.run.seconds / 3600 / 4, str = t.byCategory.strength.seconds / 3600 / 4;
  if (run < 2 || run < str * 1.5) return null;
  return {
    key: "run_vs_strength", tone: "attention", priority: 64, topic: "belasting", title: "Hardlopen neemt meer ruimte in dan kracht",
    observation: `Je loopt ${n1(run)} uur per week en doet ${n1(str)} uur krachttraining, terwijl je doel ${GOAL_LABEL[d.goal].toLowerCase()} is.`,
    evidence: [{ label: "Hardlopen", value: `${n1(run)} u per week` }, { label: "Kracht", value: `${n1(str)} u per week` }],
    cause: "Je weekindeling legt de nadruk op conditie.", confidence: "medium", confidenceReason: "De uren zijn gemeten. Het effect op spieropbouw hangt ook af van voeding en herstel.",
    nextStep: "Vervang één loop per week door een krachttraining, of loop na je krachttraining in plaats van ervoor.", metric: "strength_per_week",
  };
}

function improving(d: CoachData): Insight | null {
  let best: { l: LiftSession; p: NonNullable<ReturnType<typeof progress>> } | null = null;
  for (const h of untested(d)) {
    if (h.at(-1)!.date < addDays(d.today, -21) || stagnation(h)?.stalled) continue;
    const p = progress(h, d.today);
    if (p && p.change >= 0.03 && (!best || p.change + (h[0].compound ? 0.05 : 0) > best.p.change + (best.l.compound ? 0.05 : 0))) best = { l: h.at(-1)!, p };
  }
  if (!best) return null;
  const { l, p } = best;
  return {
    key: `improving:${l.exerciseSlug}`, tone: "positive", priority: 35, topic: "kracht", title: `${l.exerciseName} gaat vooruit`,
    observation: `In twaalf weken ging je van ${n1(p.from)} naar ${n1(p.to)} ${l.bodyweight ? "herhalingen" : "kg geschatte 1RM"}.`,
    evidence: [{ label: "Vooruitgang", value: `+${n1(p.change * 100)}%` }, { label: "Trainingen", value: String(p.sessions) }],
    cause: "Je verhoogt regelmatig je herhalingen of gewicht.", confidence: p.sessions >= 8 ? "high" : "medium", confidenceReason: `Gebaseerd op ${p.sessions} trainingen. Een 1RM-schatting heeft een marge van enkele procenten.`,
    nextStep: "Ga door met dezelfde opbouw: eerst herhalingen, dan gewicht.", metric: `e1rm:${l.exerciseSlug}`,
  };
}

function runMonth(d: CoachData): Insight | null {
  const day = Number(d.today.slice(8));
  if (day < 7) return null;
  const prevStart = addMonths(monthStart(d.today), -1);
  const now = totals(inMonth(d.activities, d.today)).byCategory.run;
  const prev = totals(d.activities.filter((a) => a.date >= prevStart && a.date <= addDays(prevStart, Math.min(day, daysInMonth(prevStart)) - 1))).byCategory.run;
  if (prev.meters < 5000 || now.meters < prev.meters * 1.1) return null;
  return {
    key: "run_up", tone: "positive", priority: 30, topic: "conditie", title: "Je loopt meer dan vorige maand",
    observation: `Tot nu toe deze maand liep je ${n1(now.meters / 1000)} km. Vorige maand stond je op dit moment op ${n1(prev.meters / 1000)} km.`,
    evidence: [{ label: "Deze maand", value: `${n1(now.meters / 1000)} km in ${now.count} keer` }, { label: "Vorige maand tot deze dag", value: `${n1(prev.meters / 1000)} km in ${prev.count} keer` }],
    cause: "Je loopt vaker of verder.", confidence: "high", confidenceReason: "Dit is een directe telling, met hetzelfde aantal dagen vergeleken.",
    nextStep: "Verhoog je weekafstand rustig, met ongeveer 10% per week.", metric: "run_km",
  };
}

function thisWeek(d: CoachData): Insight | null {
  const t = totals(inWeek(d.activities, d.today));
  if (t.byCategory.strength.count < 2) return null;
  const n = t.byCategory.strength.count;
  return {
    key: "week_strength", tone: "positive", priority: 15, topic: "frequentie", title: `Al ${n} krachttrainingen deze week`,
    observation: `Je deed deze week ${n} krachttrainingen en was in totaal ${n1(t.seconds / 3600)} uur actief.`,
    evidence: [{ label: "Krachttrainingen", value: String(n) }, { label: "Actieve tijd", value: `${n1(t.seconds / 3600)} u` }],
    cause: "Je houdt je ritme vast.", confidence: "high", confidenceReason: "Dit is een directe telling.", nextStep: "Laat minstens één dag rust tussen trainingen van dezelfde spiergroep.", metric: "strength_per_week",
  };
}

/** Hoe je geschatte tijd en je verste loop veranderden in vier weken. Alleen met een loopdoel. */
function race(d: CoachData): (Insight | null)[] {
  const aim = d.aims.race;
  if (!aim) return [];
  const now = raceView(d.activities, d.today, aim), old = raceView(d.activities, addDays(d.today, -28), aim), name = `${n1(aim.km)} km`, base = { topic: "conditie" as const, metric: null, confidence: "medium" as Confidence };
  if (now.reached) return [{ ...base, key: "race_done", tone: "positive", priority: 90, title: `Je doel is gehaald: ${name} op ${n1(kmh(aim.pace))} km/u`, observation: "Je liep de hele afstand in je doeltempo of sneller.", evidence: [], cause: "Je bouwde afstand en tempo op.", confidence: "high", confidenceReason: "Dit is gemeten.", nextStep: "Kies bij Instellingen, Doelen een nieuwe afstand of een hoger tempo." }];
  const out: (Insight | null)[] = [];
  if (now.speed && old.speed && !now.speed.rough) {
    const gain = Math.round((old.speed.pace - now.speed.pace) * aim.km), time = (p: number) => clock(p * aim.km), up = gain > 0;
    if (Math.abs(gain) >= old.speed.pace * aim.km * 0.01) out.push({ ...base, key: up ? "race_faster" : "race_slower", tone: up ? "positive" : "attention", priority: up ? 45 : 57, title: `Je ${name} is naar schatting ${clock(Math.abs(gain))} ${up ? "sneller" : "langzamer"}`,
      observation: `Je loopt ${name} nu naar schatting in ${time(now.speed.pace)}. Vier weken geleden was dat ${time(old.speed.pace)}.`, evidence: [{ label: "Nu", value: time(now.speed.pace) }, { label: "Vier weken geleden", value: time(old.speed.pace) }, { label: "Doel", value: time(aim.pace) }],
      cause: up ? "Je liep de laatste weken sneller of verder." : "Je snelste loop is langer dan zes weken geleden. Liep je vooral rustig, dan zegt dit weinig.", confidenceReason: "Een schatting uit je snelste loop van zes weken.", nextStep: up ? "Houd je rustige loops rustig, dan blijf je dit volhouden." : "Loop een keer een stuk in je doeltempo als het schema dat vraagt." });
  }
  if (now.longest && old.longest && now.longest.km - old.longest.km >= 0.5) out.push({ ...base, key: "race_further", tone: "positive", priority: 42, title: `Je loopt ${n1(now.longest.km - old.longest.km)} km verder dan vier weken geleden`, observation: `Je verste loop ging van ${n1(old.longest.km)} naar ${n1(now.longest.km)} km.`, evidence: [{ label: "Verste loop", value: `${n1(now.longest.km)} km` }, { label: "Doel", value: name }], cause: "Je maakte je loops stap voor stap langer.", confidence: "high", confidenceReason: "Dit is gemeten.", nextStep: "Maak je rustige loop steeds vijf minuten langer." });
  return out;
}

/** Waar de tweede app mee opent: eerst wat rust vraagt, dan de doelen, dan de rest. */
const ORDER: Topic[] = ["herstel", "belasting", "conditie", "gewicht"];
/** Hooguit één signaal per onderwerp, zodat drie stilstaande apparaten niet de hele lijst vullen. */
export function perTopic<T extends { topic: Topic }>(all: T[], max: number): T[] {
  const rank = (t: Topic) => (ORDER.includes(t) ? ORDER.indexOf(t) : ORDER.length);
  return all.filter((x, i) => all.findIndex((y) => y.topic === x.topic) === i).sort((a, b) => rank(a.topic) - rank(b.topic)).slice(0, max);
}

/** Alle signalen, belangrijkste eerst. */
export function analyse(d: CoachData): Insight[] {
  return [testStall(d), testGain(d), ...stalls(d), protein(d), muscles(d), weight(d), loadSpike(d), recovery(d), strengthFrequency(d), runVersusStrength(d), improving(d), runMonth(d), thisWeek(d), ...race(d)]
    .filter((x): x is Insight => x !== null).sort((a, b) => b.priority - a.priority);
}
