import { asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { workSets } from "@/lib/domain/strength";
import { getContext } from "@/server/context";
import { lifts, listedActivities, weightPoints } from "@/server/queries";

/** Puntkomma en decimale komma, zodat een Nederlandse spreadsheet het direct goed opent. */
function csv(head: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    if (v === null) return "";
    if (typeof v === "number") return String(v).replace(".", ",");
    // Tekst die met een formuleteken begint, mag geen formule worden.
    const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}
export async function exporteer(req: Request) {
  const ctx = await getContext(), id = ctx.profileId, kind = new URL(req.url).searchParams.get("soort"), name = `movara${ctx.isDemo ? "-demo" : ""}-${kind ?? "export"}-${ctx.today}`;
  const file = (body: string, type: string, ext: string) => new Response(body, { headers: { "content-type": `${type}; charset=utf-8`, "content-disposition": `attachment; filename="${name}.${ext}"`, "cache-control": "no-store" } });
  if (kind === "activiteiten") return file(csv(["datum", "sport", "categorie", "naam", "duur_min", "afstand_km", "hartslag", "hoogtemeters", "volume_kg", "bron", "sportmoment"], (await listedActivities(id)).filter((a) => !a.duplicateOf).map((a) => [a.date, a.typeName, a.category, a.title, Math.round(a.durationS / 6) / 10, a.distanceM === null ? null : a.distanceM / 1000, a.avgHr, a.elevationM, a.volumeKg, a.source, a.countsAsSport ? "ja" : "nee"])), "text/csv", "csv");
  if (kind === "sets") return file(csv(["datum", "oefening", "set", "gewicht_kg", "herhalingen", "rir"], (await lifts(id)).flatMap((l) => workSets(l).map((x, i) => [l.date, l.exerciseName, i + 1, x.weightKg, x.reps, x.rir]))), "text/csv", "csv");
  if (kind === "voeding") return file(csv(["datum", "product", "gram", "eiwit_g", "kcal", "koolhydraten_g", "vet_g"], (await db.select().from(s.mealEntries).where(eq(s.mealEntries.profileId, id)).orderBy(asc(s.mealEntries.localDate))).map((e) => [e.localDate, e.name, e.grams, e.protein, e.kcal, e.carbs, e.fat])), "text/csv", "csv");
  if (kind === "gewicht") return file(csv(["datum", "kg"], (await weightPoints(id)).map((w) => [w.date, w.value])), "text/csv", "csv");
  return Response.json({ error: "Onbekende export" }, { status: 404 });
}
