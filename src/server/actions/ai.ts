"use server";
import { z } from "zod";
import { action, UserError } from "../action";
import { KEY_HOW } from "../keys";
import { aiAvailable, aiError, recognizePlate } from "../ai";

/** Herkent eten op een foto. Er wordt niets opgeslagen tot de gebruiker het resultaat bevestigt. */
export const recognizePhoto = action(z.object({ dataUrl: z.string().max(4_000_000, "Deze foto is te groot.") }), async (i, ctx) => {
  if (!aiAvailable(ctx)) throw new UserError(`Fotoherkenning staat uit. ${KEY_HOW} en zet AI aan bij Instellingen.`);
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(i.dataUrl);
  if (!m) throw new UserError("Kies een JPEG-, PNG- of WebP-foto.");
  let items: Awaited<ReturnType<typeof recognizePlate>>;
  try { items = await recognizePlate(m[2], m[1] as "image/jpeg"); } catch (e) { console.error("[ai]", e instanceof Error ? e.message : e); throw new UserError(aiError(e)); }
  if (!items?.length) throw new UserError("Ik herken geen eten op deze foto. Voeg het met de hand toe.");
  return items;
}, { revalidate: false });
