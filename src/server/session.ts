import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authConfig, SESSION_COOKIE, verifySession } from "@/lib/auth";

/** Tweede controle naast proxy.ts: elke query en actie loopt hierlangs. */
export async function requireSession() {
  const cfg = authConfig();
  if (cfg.mode === "open") return;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (cfg.mode !== "password" || !(await verifySession(token, cfg.secret))) redirect("/login");
}
