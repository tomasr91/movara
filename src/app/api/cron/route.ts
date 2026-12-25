import { bearerOk } from "@/lib/auth";
import { ensureInsights } from "@/server/coach";
import { loadContext } from "@/server/context";
import { garminConfigured, syncGarmin } from "@/server/integrations/garmin";

export const maxDuration = 60;

/** Dagelijks: Garmin ophalen en de coachanalyse verversen. */
export async function GET(req: Request) {
  if (!(await bearerOk(req.headers.get("authorization"), process.env.CRON_SECRET))) return Response.json({ error: "Ongeldig token" }, { status: 401 });
  const ctx = await loadContext(false);
  let garmin = "niet ingesteld";
  if (garminConfigured()) garmin = await syncGarmin(ctx, 7).catch((e: Error) => `mislukt: ${e.message}`);
  return Response.json({ ok: true, garmin, insights: await ensureInsights(ctx) });
}
