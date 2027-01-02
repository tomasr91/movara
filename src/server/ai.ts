import Anthropic from "@anthropic-ai/sdk";
import { muscleNames } from "@/lib/domain/aims";
import { averagePerWeek, totals } from "@/lib/domain/activity-stats";
import { weeklySlope } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { analyse, liftsByExercise, type CoachData } from "@/lib/domain/insights";
import { performance, progress, round, stagnation, weeklyMuscleSets } from "@/lib/domain/strength";
import { strengthTrends } from "@/lib/domain/strength-tests";
import { CATEGORIES, CATEGORY_LABEL, GOAL_LABEL, MUSCLE_IDS, MUSCLE_LABEL } from "@/lib/domain/types";
import type { Ctx } from "./context";
import { anthropicKey, anthropicOptions, KEY_INVALID } from "./keys";

const MODEL = "claude-opus-5-6";
export const aiAvailable = (ctx: Ctx) => !!anthropicKey() && ctx.settings.aiEnabled;

const api = () => new Anthropic(anthropicOptions());
/** Wijst een veiligheidsfilter het verzoek af, dan mag een ander model het proberen. */
const fallback = () => (/fable|opus-5|sonnet-5-[56]/.test(MODEL) ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : { betas: [] });

const SYSTEM = `Je bent de coach in Movara, een persoonlijke sportapp. Je antwoordt in het Nederlands, in gewone volzinnen, nuchter en kort.

Werkwijze:
- Baseer je uitsluitend op de meegestuurde gegevens. Noem de getallen waarop je conclusie rust. Verzin niets en reken niets uit wat niet uit de gegevens volgt.
- Onder "doelen" staat wat de gebruiker wil. Elk advies past daarbij. Stel geen ander doel voor.
- Ontbreken gegevens, zeg dat dan en noem wat er nodig is.
- Bij advies houd je deze volgorde aan: wat je ziet, welke gegevens dat laten zien, een mogelijke oorzaak, hoe zeker je bent, en één concrete volgende stap.
- Noem hooguit drie verbeterpunten, belangrijkste eerst.
- Presenteer verbanden als mogelijk, niet als bewezen. Een geschatte 1RM is een schatting. Doe geen uitspraak over exacte spiergroei.
- Geef geen medische diagnose. Bij pijn, een blessure of zorgwekkende klachten verwijs je naar een arts of fysiotherapeut.
- Schrijf platte tekst met korte alinea's. Gebruik geen kopjes, tabellen of emoji.`;

/** Berekende samenvatting. Namen en notities van activiteiten gaan bewust niet mee. */
function summarizeForAi(d: CoachData) {
  const since = (n: number) => addDays(d.today, -n), avg = (xs: number[]) => (xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const recent = d.activities.filter((a) => a.date > since(28)), t = totals(recent), before = totals(d.activities.filter((a) => a.date > since(56) && a.date <= since(28)));
  const muscle = weeklyMuscleSets(d.lifts, d.today, 4), slope = weeklySlope(d.weights.filter((w) => w.date > since(35))), prot = d.protein.filter((p) => p.date > since(28) && p.date < d.today), rec = d.recovery.filter((r) => r.date > since(14)), nums = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
  return {
    vandaag: d.today, doelen: {
      hoofddoel: GOAL_LABEL[d.goal], nadruk_bij_kracht: d.aims.focus.length ? muscleNames(d.aims.focus) : "alles even belangrijk", kracht_per_week: d.aims.strength, cardio_per_week: d.aims.cardio, cardio_minuten_per_week: d.aims.minutes,
      hoogstens_herhalingen_per_set: d.aims.maxReps, gewicht_kg: d.aims.body.weight, spier_kg: d.aims.body.muscle, vetpercentage: d.aims.body.fat, rustig_lopen_onder_hartslag: d.easyHr ?? null, ...(d.aims.race && { hardlopen: `${d.aims.race.km} km op ${round(3600 / d.aims.race.pace)} km per uur` }), ...(d.food !== false && { eiwit_per_dag_vanaf_gram: d.proteinGoal }),
    },
    laatste_4_weken: { sportmomenten_per_week: round(averagePerWeek(recent, since(27), d.today)), per_sport: Object.fromEntries(CATEGORIES.filter((c) => t.byCategory[c].count || before.byCategory[c].count).map((c) => [CATEGORY_LABEL[c], { keer: t.byCategory[c].count, uren: round(t.byCategory[c].seconds / 3600), km: round(t.byCategory[c].meters / 1000), vier_weken_ervoor_keer: before.byCategory[c].count }])) },
    sets_per_spiergroep_per_week: Object.fromEntries(MUSCLE_IDS.map((m) => [MUSCLE_LABEL[m], muscle[m].sets])),
    krachtmetingen_egym: strengthTrends(d.tests, d.today).map((t) => ({ naam: t.name, laatste_kg: t.now, verandering_3_maanden_procent: t.change === null ? null : round(t.change * 100), weken_zonder_verbetering: t.stalledWeeks })),
    oefeningen: [...liftsByExercise(d.lifts).values()].filter((h) => !d.tests.some((t) => t.exerciseId === h[0].exerciseId) && h.at(-1)!.date > since(28)).map((h) => { const p = progress(h, d.today), s = stagnation(h); return { naam: h[0].exerciseName, maat: h[0].bodyweight ? "herhalingen" : "geschatte 1RM in kg", laatste: round(performance(h.at(-1)!) ?? 0), verandering_12_weken_procent: p ? round(p.change * 100) : null, weken_zonder_verbetering: s ? Math.floor(s.days / 7) : null }; }),
    ...(d.food !== false && { eiwit: { doel_gram: d.proteinGoal, gemiddeld_gram: avg(prot.map((p) => p.grams)), geregistreerde_dagen: prot.length, dagen_doel_gehaald: prot.filter((p) => p.grams >= p.goal).length } }),
    gewicht: { laatste_kg: d.weights.at(-1)?.value ?? null, kg_per_week: slope ? round(slope.perWeek, 2) : null, metingen: slope?.n ?? d.weights.length },
    herstel_14_dagen_schaal_1_tot_5: { hersteld: avg(nums(rec.map((r) => r.recovery))), vermoeidheid: avg(nums(rec.map((r) => r.fatigue))), spierpijn: avg(nums(rec.map((r) => r.soreness))), rusthartslag: avg(nums(rec.map((r) => r.restingHr))), hrv_ms: avg(nums(rec.map((r) => r.hrvMs))) },
    signalen_van_de_app: analyse(d).slice(0, 8).map((i) => ({ titel: i.title, waarneming: i.observation, betrouwbaarheid: i.confidence, voorstel: i.nextStep })),
  };
}

export function chatStream(d: CoachData, history: { role: "user" | "assistant"; content: string }[], signal: AbortSignal) {
  return api().beta.messages.stream({
    model: MODEL, max_tokens: 16_000, ...fallback(), output_config: { effort: "medium" },
    system: [{ type: "text", text: SYSTEM }, { type: "text", text: `Gegevens van de gebruiker, berekend door Movara:\n${JSON.stringify(summarizeForAi(d))}`, cache_control: { type: "ephemeral" } }],
    messages: history,
  }, { signal });
}

/** Vertaalt API-fouten naar iets waar de gebruiker iets mee kan. */
export function aiError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return KEY_INVALID;
  if (e instanceof Anthropic.RateLimitError) return "De limiet van je Anthropic-account is bereikt. Probeer het later opnieuw.";
  if (e instanceof Anthropic.APIConnectionError) return "De AI-dienst is niet bereikbaar. Probeer het zo opnieuw.";
  if (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500) return "De AI-dienst is even overbelast. Probeer het zo opnieuw.";
  return "De AI-dienst gaf een fout. De gewone inzichten blijven werken.";
}
