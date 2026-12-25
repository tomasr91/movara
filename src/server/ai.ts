import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { averagePerWeek, totals } from "@/lib/domain/activity-stats";
import { weeklySlope } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { analyse, liftsByExercise, type CoachData } from "@/lib/domain/insights";
import { performance, progress, round, stagnation, weeklyMuscleSets } from "@/lib/domain/strength";
import { CATEGORIES, CATEGORY_LABEL, GOAL_LABEL, MUSCLE_IDS, MUSCLE_LABEL } from "@/lib/domain/types";
import type { Ctx } from "./context";

export const MODEL = process.env.COACH_MODEL || "claude-opus-5-6";
export const aiAvailable = (ctx: Ctx) => !!process.env.ANTHROPIC_API_KEY && ctx.settings.aiEnabled;

let client: Anthropic | null = null;
const api = () => (client ??= new Anthropic());
/** Wijst een veiligheidsfilter het verzoek af, dan mag een ander model het proberen. */
const fallback = () => (/fable|opus-5|sonnet-5-[56]/.test(MODEL) ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : { betas: [] });

const SYSTEM = `Je bent de coach in Movara, een persoonlijke sportapp. Je antwoordt in het Nederlands, in gewone volzinnen, nuchter en kort.

Werkwijze:
- Baseer je uitsluitend op de meegestuurde gegevens. Noem de getallen waarop je conclusie rust. Verzin niets en reken niets uit wat niet uit de gegevens volgt.
- Ontbreken gegevens, zeg dat dan en noem wat er nodig is.
- Bij advies houd je deze volgorde aan: wat je ziet, welke gegevens dat laten zien, een mogelijke oorzaak, hoe zeker je bent, en één concrete volgende stap.
- Noem hooguit drie verbeterpunten, belangrijkste eerst.
- Presenteer verbanden als mogelijk, niet als bewezen. Een geschatte 1RM is een schatting. Doe geen uitspraak over exacte spiergroei.
- Geef geen medische diagnose. Bij pijn, een blessure of zorgwekkende klachten verwijs je naar een arts of fysiotherapeut.
- Schrijf platte tekst met korte alinea's. Gebruik geen kopjes, tabellen of emoji.`;

/** Berekende samenvatting. Namen en notities van activiteiten gaan bewust niet mee. */
export function summarizeForAi(d: CoachData) {
  const since = (n: number) => addDays(d.today, -n), avg = (xs: number[]) => (xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const recent = d.activities.filter((a) => a.date > since(28)), t = totals(recent), before = totals(d.activities.filter((a) => a.date > since(56) && a.date <= since(28)));
  const muscle = weeklyMuscleSets(d.lifts, d.today, 4), slope = weeklySlope(d.weights.filter((w) => w.date > since(35))), prot = d.protein.filter((p) => p.date > since(28) && p.date < d.today), rec = d.recovery.filter((r) => r.date > since(14)), nums = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
  return {
    vandaag: d.today, hoofddoel: GOAL_LABEL[d.goal],
    laatste_4_weken: { sportmomenten_per_week: round(averagePerWeek(recent, since(27), d.today)), per_sport: Object.fromEntries(CATEGORIES.filter((c) => t.byCategory[c].count || before.byCategory[c].count).map((c) => [CATEGORY_LABEL[c], { keer: t.byCategory[c].count, uren: round(t.byCategory[c].seconds / 3600), km: round(t.byCategory[c].meters / 1000), vier_weken_ervoor_keer: before.byCategory[c].count }])) },
    sets_per_spiergroep_per_week: Object.fromEntries(MUSCLE_IDS.map((m) => [MUSCLE_LABEL[m], muscle[m].sets])),
    oefeningen: [...liftsByExercise(d.lifts).values()].filter((h) => h.at(-1)!.date > since(28)).map((h) => { const p = progress(h, d.today), s = stagnation(h); return { naam: h[0].exerciseName, maat: h[0].bodyweight ? "herhalingen" : "geschatte 1RM in kg", laatste: round(performance(h.at(-1)!) ?? 0), verandering_12_weken_procent: p ? round(p.change * 100) : null, weken_zonder_verbetering: s ? Math.floor(s.days / 7) : null }; }),
    eiwit: { doel_gram: d.proteinGoal, gemiddeld_gram: avg(prot.map((p) => p.grams)), geregistreerde_dagen: prot.length, dagen_doel_gehaald: prot.filter((p) => p.grams >= p.goal).length },
    gewicht: { laatste_kg: d.weights.at(-1)?.value ?? null, kg_per_week: slope ? round(slope.perWeek, 2) : null, metingen: slope?.n ?? d.weights.length },
    slaap_14_dagen: { gemiddeld_uren: ((m) => (m === null ? null : round(m / 60)))(avg(d.sleep.filter((s) => s.date > since(14)).map((s) => s.minutes))) },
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

const Plate = z.object({
  items: z.array(z.object({ name: z.string().describe("Nederlandse naam"), grams: z.number().describe("Geschat gewicht zoals het op het bord ligt"), protein: z.number().describe("Eiwit in gram voor deze hoeveelheid"), kcal: z.number().describe("Kilocalorieën voor deze hoeveelheid"), certain: z.boolean().describe("Of product en hoeveelheid goed te zien zijn") })),
});
export async function recognizePlate(base64: string, mediaType: "image/jpeg" | "image/png" | "image/webp") {
  const r = await api().messages.parse({
    model: MODEL, max_tokens: 16_000, output_config: { effort: "low", format: zodOutputFormat(Plate) },
    messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: mediaType, data: base64 } }, { type: "text", text: "Welk eten zie je? Geef elk onderdeel apart met een schatting van het gewicht, het eiwit en de energie. Schat voorzichtig en zet certain op false bij twijfel. Staat er geen eten op de foto, geef dan een lege lijst." }] }],
  });
  if (r.stop_reason !== "end_turn" || !r.parsed_output) return null;
  return r.parsed_output.items.slice(0, 15).map((i) => ({ ...i, name: i.name.slice(0, 120), grams: Math.min(5000, Math.max(0, Math.round(i.grams))), protein: Math.min(500, Math.max(0, round(i.protein))), kcal: Math.min(10_000, Math.max(0, Math.round(i.kcal))) }));
}

/** Vertaalt API-fouten naar iets waar de gebruiker iets mee kan. */
export function aiError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "De API-sleutel van Anthropic werkt niet. Controleer ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError) return "De limiet van je Anthropic-account is bereikt. Probeer het later opnieuw.";
  if (e instanceof Anthropic.APIConnectionError) return "De AI-dienst is niet bereikbaar. Probeer het zo opnieuw.";
  if (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500) return "De AI-dienst is even overbelast. Probeer het zo opnieuw.";
  return "De AI-dienst gaf een fout. De gewone inzichten blijven werken.";
}
