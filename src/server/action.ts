import "server-only";
import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { z } from "zod";
import { getContext, type Ctx } from "./context";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** Fout met een tekst die de gebruiker mag zien. */
export class UserError extends Error {}

/** Elke mutatie: sessie controleren, invoer valideren, uitvoeren, pagina's verversen. */
export function action<S extends z.ZodType, T>(schema: S, run: (input: z.output<S>, ctx: Ctx) => Promise<T>, o: { revalidate?: boolean } = {}) {
  return async (input: z.input<S>): Promise<Result<T>> => {
    const ctx = await getContext();
    const parsed = schema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Controleer je invoer." };
    try {
      const data = await run(parsed.data, ctx);
      if (o.revalidate !== false) revalidatePath("/", "layout");
      return { ok: true, data };
    } catch (e) {
      if (isRedirectError(e)) throw e;
      if (e instanceof UserError) return { ok: false, error: e.message };
      console.error("[movara]", e);
      return { ok: false, error: "Opslaan is niet gelukt. Probeer het opnieuw." };
    }
  };
}
