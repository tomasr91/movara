import { averagePerWeek, inMonth, inWeek, totals } from "./activity-stats";
import { movingAverage, weeklySlope, weightVerdict, type DayValue } from "./body";
import { addDays, addMonths, daysInMonth, monthStart, weekStart } from "./dates";
import { performance, progress, round, SETS_LOW, stagnation, weeklyMuscleSets } from "./strength";
import { effort, SAME, strengthTrends, type StrengthTest, type StrengthTrend } from "./strength-tests";
import { GOAL_LABEL, MUSCLE_IDS, MUSCLE_LABEL, type ActivityRow, type Goal, type LiftSession, type MuscleId } from "./types";

export type CoachData = {
  today: string; goal: Goal;
  activities: ActivityRow[]; lifts: LiftSession[]; tests: StrengthTest[];
  protein: { date: string; grams: number; goal: number }[];
  proteinGoal: number;
  weights: DayValue[];
  sleep: { date: string; minutes: number; quality: number | null }[];
  recovery: { date: string; fatigue: number | null; soreness: number | null; recovery: number | null; restingHr: number | null; hrvMs: number | null }[];
};

export type Confidence = "low" | "medium" | "high";
export type Topic = "kracht" | "spieren" | "voeding" | "gewicht" | "herstel" | "belasting" | "conditie" | "frequentie";
export type Insight = {
  key: string; tone: "attention" | "positive" | "neutral"; priority: number; topic: Topic;
  title: string; observation: string; evidence: { label: string; value: string }[];
  cause: string; confidence: Confidence; confidenceReason: string; nextStep: string; metric: string | null;
};

const n1 = (n: number, d = 1) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: d }).format(n);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`);
const hm = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")} u`;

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
  const less = [fewer && `trainde je dit apparaat ${was.sessions} keer, nu ${now.sessions} keer`, fewerSets && `deed je gemiddeld ${n1(was.sets)} sets per keer, nu ${n1(now.sets)}`].filter((x): x is string => !!x);
  return {
    key: `teststall:${t.slug}`, tone: "attention", priority: 80 + Math.min(t.stalledWeeks, 8), topic: "kracht", title: `${t.name} staat ${t.stalledWeeks} weken stil`,
    observation: `Je beste krachtmeting was ${n1(t.best.value)} kg, ${t.stalledWeeks} weken geleden. De laatste was ${n1(t.now)} kg.`,
    evidence: all.slice(0, 4).map((x) => ({ label: x.name, value: `${n1(x.now)} kg, beste ${n1(x.best.value)} kg` })),
    cause: less.length ? `Mogelijk krijgt de spier minder prikkel. In de vier weken tot je beste meting ${less.join(", en ")}.` : "Mogelijk is de prikkel al een tijd hetzelfde. Een meting schommelt ook van dag tot dag.",
    confidence: t.points.length >= 6 ? "high" : "medium", confidenceReason: `Gebaseerd op ${t.points.length} krachtmetingen van EGYM op dit apparaat.`,
    nextStep: now.sets > 0 && now.sets < 1.5 ? "Doe de komende vier weken twee sets op dit apparaat in plaats van één."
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
    const sleep = avg(d.sleep.filter((x) => x.date > addDays(d.today, -14)).map((x) => x.minutes));
    const causes = [proteinLow && "je eiwitinname, die onder je doel ligt", sleep !== null && sleep < 420 && "korte nachten"].filter((x): x is string => !!x);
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
  const sessions = new Set(recent.map((l) => l.workoutId)).size;
  if (sessions < 4) return null;
  const w = weeklyMuscleSets(d.lifts, d.today, 4);
  const behind = MUSCLE_IDS.filter((m) => w[m].sets < 6).sort((a, b) => w[a].sets - w[b].sets).slice(0, 3);
  if (!behind.length) return null;
  const names = behind.map((m) => MUSCLE_LABEL[m].toLowerCase());
  return {
    key: `muscles:${behind[0]}`, tone: "attention", priority: 62, topic: "spieren",
    title: `${names.length === 1 ? `${MUSCLE_LABEL[behind[0]]} krijgt` : `${list(names).replace(/^./, (c) => c.toUpperCase())} krijgen`} weinig sets`,
    observation: `In de laatste vier volledige weken bleef het aantal sets voor ${list(names)} ruim onder de ${SETS_LOW} per week.`,
    evidence: behind.map((m) => ({ label: MUSCLE_LABEL[m], value: `${n1(w[m].sets)} sets per week` })),
    cause: "Je trainingen bevatten er weinig directe oefeningen voor, of die oefeningen vallen vaker af.",
    confidence: sessions >= 8 ? "high" : "medium", confidenceReason: `Gebaseerd op ${sessions} trainingen in vier weken. Secundaire spiergroepen tellen voor een halve set.`,
    nextStep: `Voeg twee keer per week 2 tot 3 sets toe voor ${names[0]}.`, metric: `sets:${behind[0]}`,
  };
}

function weight(d: CoachData): Insight | null {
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
  if (v === "ok") return {
    ...base, key: "weight_ok", tone: "positive", priority: 22, title: "Je gewichtstrend past bij je doel",
    observation: `Je gewicht beweegt met ${change}.`, cause: "Je energie-inname sluit aan bij je doel.", nextStep: "Houd je voeding zoals hij is en kijk over vier weken opnieuw.",
  };
  const flat = Math.abs(s.perWeek) < cur * 0.001, less = v === "above";
  return {
    ...base, key: `weight_${v}`, tone: "attention", priority: 70,
    title: flat ? "Je gewicht beweegt niet" : less ? "Je gewicht stijgt sneller dan bij je doel past" : "Je gewicht daalt sneller dan bij je doel past",
    observation: `Je doel is ${GOAL_LABEL[d.goal].toLowerCase()}, maar je gewicht verandert met ${change}.`,
    cause: less ? "Je eet waarschijnlijk meer energie dan dit doel vraagt." : "Je eet waarschijnlijk minder energie dan dit doel vraagt.",
    nextStep: less ? "Eet ongeveer 200 kcal per dag minder, met hetzelfde eiwit, en beoordeel na drie weken." : "Eet ongeveer 200 kcal per dag extra, vooral rond je training, en beoordeel na drie weken.",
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
    nextStep: "Plan de komende week één extra rustdag en let op slaap en spierpijn.", metric: null,
  };
  return null;
}

function recovery(d: CoachData): Insight | null {
  const week = d.sleep.filter((s) => s.date > addDays(d.today, -7)), scores = d.recovery.filter((r) => r.date > addDays(d.today, -7));
  const sleep = avg(week.map((s) => s.minutes)), feel = avg(scores.map((r) => r.recovery).filter((x): x is number => x !== null));
  const hrNow = avg(scores.map((r) => r.restingHr).filter((x): x is number => x !== null));
  const hrBase = d.recovery.filter((r) => r.date <= addDays(d.today, -7) && r.date > addDays(d.today, -42)).map((r) => r.restingHr).filter((x): x is number => x !== null);
  const signals: { label: string; value: string }[] = [];
  if (week.length >= 4 && sleep! < 420) signals.push({ label: "Slaap laatste 7 dagen", value: `${hm(sleep!)} per nacht` });
  if (scores.length >= 3 && feel !== null && feel <= 2.5) signals.push({ label: "Ervaren herstel", value: `${n1(feel)} van 5` });
  if (hrNow !== null && hrBase.length >= 7 && hrNow - avg(hrBase)! >= 5) signals.push({ label: "Rusthartslag", value: `${Math.round(hrNow)}, normaal ${Math.round(avg(hrBase)!)}` });
  if (!signals.length) return null;
  return {
    key: "recovery_low", tone: "attention", priority: 58 + signals.length * 10, topic: "herstel",
    title: signals.length > 1 ? "Meerdere signalen wijzen op matig herstel" : week.length >= 4 && sleep! < 420 ? "Je slaapt kort" : "Je herstel blijft achter",
    observation: "Je herstelgegevens van deze week liggen lager dan wenselijk is naast je training.", evidence: signals,
    cause: "Te weinig slaap, een drukke periode of meer training dan je gewend bent.",
    confidence: signals.length > 1 ? "medium" : "low", confidenceReason: "Dit zijn aanwijzingen op basis van eigen registraties, geen medische beoordeling.",
    nextStep: "Ga deze week drie avonden een half uur eerder naar bed en houd de zwaarste training op de dag na je beste nacht.", metric: "sleep_avg",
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

/** Alle signalen, belangrijkste eerst. */
export function analyse(d: CoachData): Insight[] {
  return [testStall(d), testGain(d), ...stalls(d), protein(d), muscles(d), weight(d), loadSpike(d), recovery(d), strengthFrequency(d), runVersusStrength(d), improving(d), runMonth(d), thisWeek(d)]
    .filter((x): x is Insight => x !== null).sort((a, b) => b.priority - a.priority);
}

/** Hooguit drie verbeterpunten tegelijk, en niet drie keer hetzelfde onderwerp. */
export function improvements(all: Insight[], max = 3): Insight[] {
  const out: Insight[] = [];
  for (const i of all.filter((x) => x.tone === "attention")) {
    if (out.length < max && !out.some((o) => o.topic === i.topic)) out.push(i);
  }
  return out;
}

/* ------------------------------------------------------- Meetbare grootheden */

export type Metric = { label: string; unit: string; value: number | null; better: "up" | "down" | "none"; tolerance: number };
export function metric(d: CoachData, key: string): Metric | null {
  const [k, arg] = key.split(":");
  const since = (days: number) => addDays(d.today, -days);
  switch (k) {
    case "protein_avg": {
      const p = d.protein.filter((x) => x.date > since(15) && x.date < d.today);
      return { label: "Eiwit per dag", unit: "g", value: p.length >= 3 ? round(avg(p.map((x) => x.grams))!, 0) : null, better: "up", tolerance: 5 };
    }
    case "sleep_avg": {
      const s = d.sleep.filter((x) => x.date > since(14));
      return { label: "Slaap per nacht", unit: "min", value: s.length >= 3 ? round(avg(s.map((x) => x.minutes))!, 0) : null, better: "up", tolerance: 10 };
    }
    case "strength_per_week":
      return { label: "Krachttrainingen per week", unit: "", value: round(d.activities.filter((a) => a.category === "strength" && a.date > since(28)).length / 4), better: "up", tolerance: 0.2 };
    case "run_km":
      return { label: "Hardloopkilometers per week", unit: "km", value: round(totals(d.activities.filter((a) => a.date > since(28))).byCategory.run.meters / 4000), better: "none", tolerance: 1 };
    case "weight_slope": {
      const s = weeklySlope(d.weights.filter((w) => w.date > since(35)));
      return { label: "Gewicht per week", unit: "kg", value: s ? round(s.perWeek, 2) : null, better: d.goal === "fat_loss" ? "down" : d.goal === "maintain" || d.goal === "endurance" ? "none" : "up", tolerance: 0.05 };
    }
    case "sets":
      return MUSCLE_IDS.includes(arg as MuscleId)
        ? { label: `Sets ${MUSCLE_LABEL[arg as MuscleId].toLowerCase()} per week`, unit: "", value: weeklyMuscleSets(d.lifts, d.today)[arg as MuscleId].sets, better: "up", tolerance: 1 } : null;
    case "test": {
      const h = d.tests.filter((t) => t.exerciseSlug === arg), last = h.at(-1);
      return last ? { label: `${last.exerciseName}, krachtmeting`, unit: "kg", value: last.date > since(42) ? last.kg : null, better: "up", tolerance: last.kg * 0.01 } : null;
    }
    case "e1rm": {
      const h = d.lifts.filter((l) => l.exerciseSlug === arg);
      if (!h.length) return null;
      const v = h.filter((l) => l.date > since(28)).map(performance).filter((x): x is number => x !== null);
      return { label: `${h[0].exerciseName}, ${h[0].bodyweight ? "herhalingen" : "geschatte 1RM"}`, unit: h[0].bodyweight ? "" : "kg", value: v.length ? round(Math.max(...v)) : null, better: "up", tolerance: h[0].bodyweight ? 0.5 : Math.max(...(v.length ? v : [0])) * 0.01 };
    }
  }
  return null;
}

export type Outcome = "improved" | "unchanged" | "worse" | "unknown";
export function judge(baseline: number | null, m: Metric | null): Outcome {
  if (baseline === null || !m || m.value === null || m.better === "none") return "unknown";
  const delta = (m.value - baseline) * (m.better === "up" ? 1 : -1);
  return delta > m.tolerance ? "improved" : delta < -m.tolerance ? "worse" : "unchanged";
}

/* ----------------------------------------------------------- Vaste vragen */

export const QUESTIONS = [
  { id: "spiermassa", q: "Waarom bouw ik weinig spiermassa op?", topics: ["voeding", "gewicht", "spieren", "kracht", "herstel"] },
  { id: "sterker", q: "Waarom word ik niet sterker?", topics: ["kracht", "frequentie", "herstel", "voeding"] },
  { id: "achterblijvers", q: "Welke spiergroepen blijven achter?", topics: ["spieren"] },
  { id: "volume", q: "Is mijn trainingsvolume voldoende?", topics: ["spieren"] },
  { id: "genoeg", q: "Train ik voldoende?", topics: ["frequentie", "belasting"] },
  { id: "eiwit", q: "Is mijn eiwitinname goed?", topics: ["voeding"] },
  { id: "gewicht", q: "Past mijn gewichtstrend bij mijn doel?", topics: ["gewicht"] },
  { id: "balans", q: "Loop ik te veel in verhouding tot mijn krachttraining?", topics: ["belasting"] },
  { id: "herstel", q: "Herstel ik voldoende?", topics: ["herstel", "belasting"] },
  { id: "vooruit", q: "Welke oefeningen gaan vooruit?", topics: ["kracht"] },
  { id: "stagnatie", q: "Waar stagneer ik?", topics: ["kracht"] },
  { id: "veranderen", q: "Wat moet ik veranderen?", topics: ["kracht", "spieren", "voeding", "gewicht", "herstel", "belasting", "frequentie"] },
] as const satisfies readonly { id: string; q: string; topics: readonly Topic[] }[];

export type Answer = { text: string; facts: { label: string; value: string }[]; insights: Insight[] };

/** Antwoord zonder AI, volledig uit berekende gegevens. */
export function answer(id: string, d: CoachData): Answer | null {
  const q = QUESTIONS.find((x) => x.id === id);
  if (!q) return null;
  const all = analyse(d).filter((i) => (q.topics as readonly Topic[]).includes(i.topic));
  const attention = improvements(all), t4 = totals(d.activities.filter((a) => a.date > addDays(d.today, -28)));
  const facts: Answer["facts"] = [];
  const w = weeklyMuscleSets(d.lifts, d.today, 4), sorted = [...MUSCLE_IDS].sort((a, b) => w[a].sets - w[b].sets);
  const none = (what: string) => `Daar kan ik nog niets over zeggen. ${what}`;
  const lead = (fine: string, missing: string, enough: boolean) => (attention.length ? attention[0].observation : enough ? fine : none(missing));
  const enoughLifts = new Set(d.lifts.filter((l) => l.date > addDays(d.today, -28)).map((l) => l.workoutId)).size >= 4;

  switch (id) {
    case "achterblijvers": case "volume":
      if (!enoughLifts) return { text: none("Registreer eerst minstens vier krachttrainingen met sets binnen vier weken."), facts, insights: [] };
      facts.push(...sorted.slice(0, id === "volume" ? 10 : 4).map((m) => ({ label: MUSCLE_LABEL[m], value: `${n1(w[m].sets)} sets per week` })));
      return { text: attention.length ? attention[0].observation : `Alle spiergroepen zitten op minstens 6 sets per week. Voor groei is ongeveer 10 tot 20 een gangbare richtlijn, dus de onderste in deze lijst hebben de meeste ruimte.`, facts, insights: attention };
    case "vooruit": case "stagnatie": {
      const rows: { name: string; change: number; stalled: boolean; days: number }[] = [];
      for (const t of strengthTrends(d.tests, d.today)) rows.push({ name: t.name, change: t.change ?? 0, stalled: t.stalledWeeks !== null, days: (t.stalledWeeks ?? 0) * 7 });
      for (const h of untested(d)) {
        if (h.at(-1)!.date < addDays(d.today, -28)) continue;
        const p = progress(h, d.today), s = stagnation(h);
        if (p || s) rows.push({ name: h[0].exerciseName, change: p?.change ?? 0, stalled: !!s?.stalled, days: s?.days ?? 0 });
      }
      if (!rows.length) return { text: none("Ik heb per oefening minstens vier trainingen nodig."), facts, insights: [] };
      const pick = id === "vooruit" ? rows.filter((r) => r.change >= 0.02 && !r.stalled).sort((a, b) => b.change - a.change) : rows.filter((r) => r.stalled).sort((a, b) => b.days - a.days);
      facts.push(...pick.slice(0, 6).map((r) => ({ label: r.name, value: id === "vooruit" ? `+${n1(r.change * 100)}% in 12 weken` : `${Math.floor(r.days / 7)} weken zonder verbetering` })));
      return {
        text: id === "vooruit" ? (pick.length ? `${pick.length} van je ${rows.length} gevolgde oefeningen gaan duidelijk vooruit.` : "Geen van je gevolgde oefeningen laat op dit moment duidelijke vooruitgang zien.")
          : pick.length ? `Je staat stil bij ${list(pick.slice(0, 4).map((r) => r.name))}.` : "Je stagneert nergens. Bij alle gevolgde oefeningen was er de afgelopen vier weken een verbetering.",
        facts, insights: all.filter((i) => (id === "vooruit" ? i.tone === "positive" : i.tone === "attention")).slice(0, 3),
      };
    }
    case "genoeg": {
      const perWeek = averagePerWeek(d.activities, addDays(d.today, -27), d.today);
      facts.push({ label: "Sportmomenten per week", value: n1(perWeek) }, { label: "Krachttrainingen per week", value: n1(t4.byCategory.strength.count / 4) }, { label: "Actieve tijd per week", value: `${n1(t4.seconds / 4 / 3600)} u` });
      const ok = t4.seconds / 4 / 60 >= 150 && t4.byCategory.strength.count / 4 >= 2;
      return { text: attention.length ? attention[0].observation : t4.count === 0 ? none("Er zijn in de laatste vier weken geen activiteiten geregistreerd.") : ok ? "Ja. Je zit boven 150 minuten beweging en twee krachttrainingen per week, wat de algemene beweegrichtlijn vraagt." : "Je zit nog onder 150 minuten beweging of twee krachttrainingen per week. Dat is een goed eerste doel.", facts, insights: attention };
    }
    case "balans":
      facts.push({ label: "Hardlopen", value: `${n1(t4.byCategory.run.seconds / 4 / 3600)} u per week` }, { label: "Kracht", value: `${n1(t4.byCategory.strength.seconds / 4 / 3600)} u per week` });
      return { text: attention.length ? attention[0].observation : t4.count ? `Nee. De verhouding past bij je doel ${GOAL_LABEL[d.goal].toLowerCase()}.` : none("Er zijn nog te weinig activiteiten."), facts, insights: attention };
    case "eiwit": {
      const p = d.protein.filter((x) => x.date > addDays(d.today, -15) && x.date < d.today);
      if (p.length) facts.push({ label: "Gemiddeld per dag", value: `${Math.round(avg(p.map((x) => x.grams))!)} g` }, { label: "Doel", value: `${d.proteinGoal} g` }, { label: "Geregistreerde dagen", value: `${p.length} van 14` });
      return { text: all[0]?.observation ?? (p.length >= 5 ? "Je zit net onder je doel. Dat verschil is klein genoeg om je geen zorgen over te maken." : none("Registreer je eiwit op minstens vijf dagen binnen twee weken.")), facts, insights: attention };
    }
    case "gewicht":
      return { text: all[0]?.observation ?? none("Ik heb minstens vijf wegingen over twee weken nodig."), facts: all[0]?.evidence ?? [], insights: attention };
    case "herstel":
      return { text: lead("Je slaap en ervaren herstel geven geen reden om minder te trainen.", "Vul een paar dagen je slaap en herstel in.", d.sleep.filter((s) => s.date > addDays(d.today, -7)).length >= 3), facts: attention[0]?.evidence ?? [], insights: attention };
    case "veranderen":
      return { text: attention.length ? `Dit zijn de ${attention.length === 1 ? "belangrijkste stap" : `${attention.length} stappen met waarschijnlijk het meeste effect`}. Begin met de eerste.` : enoughLifts ? "Er springt niets uit. Houd je huidige aanpak vol en kijk over twee weken opnieuw." : none("Registreer eerst een paar weken je training en voeding."), facts, insights: attention };
    default:
      return { text: attention.length ? `Uit je gegevens komen ${attention.length === 1 ? "één mogelijke verklaring" : `${attention.length} mogelijke verklaringen`}. ${attention[0].observation}` : enoughLifts ? "Je gegevens laten geen duidelijke rem zien. Spieropbouw gaat langzaam: beoordeel het over maanden, met metingen en kracht samen." : none("Registreer eerst minstens vier weken training, voeding en gewicht."), facts, insights: attention };
  }
}
