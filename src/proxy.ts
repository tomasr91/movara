import { NextResponse, type NextRequest } from "next/server";
import { authConfig, SESSION_COOKIE, verifySession } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const cfg = authConfig();
  if (cfg.mode === "open") return NextResponse.next();
  if (cfg.mode === "misconfigured") {
    return new NextResponse(`Movara is nog niet ingesteld. ${cfg.reason}`, { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  if (await verifySession(request.cookies.get(SESSION_COOKIE)?.value, cfg.secret)) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  const url = new URL("/login", request.url);
  if (request.nextUrl.pathname !== "/") url.searchParams.set("naar", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // /api/import en /api/cron controleren zelf een bearer-token.
  matcher: ["/((?!login|api/import|api/cron|_next/static|_next/image|icon|apple-icon|manifest.webmanifest|favicon.ico).*)"],
};
