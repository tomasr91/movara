import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getContext } from "@/server/context";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext(), id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const [p] = await db.select({ data: s.progressPhotos.data, mime: s.progressPhotos.mime }).from(s.progressPhotos).where(and(eq(s.progressPhotos.id, id.data), eq(s.progressPhotos.profileId, ctx.profileId)));
  if (!p) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(p.data), { headers: { "content-type": p.mime, "cache-control": "private, max-age=86400" } });
}
