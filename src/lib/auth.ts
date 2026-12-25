/** Toegang met één wachtwoord. Werkt in zowel proxy als server (Web Crypto). */
export const SESSION_COOKIE = "movara_session";
export const SESSION_DAYS = 90;

export type AuthConfig = { mode: "open" } | { mode: "password"; password: string; secret: string } | { mode: "misconfigured"; reason: string };

export function authConfig(env: Record<string, string | undefined> = process.env): AuthConfig {
  const password = env.APP_PASSWORD ?? "", secret = env.SESSION_SECRET ?? "";
  if (password || secret) {
    if (password.length < 12) return { mode: "misconfigured", reason: "APP_PASSWORD moet minimaal 12 tekens hebben." };
    if (secret.length < 32) return { mode: "misconfigured", reason: "SESSION_SECRET moet minimaal 32 tekens hebben." };
    return { mode: "password", password, secret };
  }
  // Lokaal ontwikkelen mag zonder wachtwoord; een productiebuild nooit.
  return env.NODE_ENV === "production" ? { mode: "misconfigured", reason: "Stel APP_PASSWORD en SESSION_SECRET in." } : { mode: "open" };
}

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
function same(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
/** Vergelijkt geheimen in constante tijd, ook bij ongelijke lengte. */
export const secretEquals = async (a: string, b: string) => same(await hmac("movara-compare", a), await hmac("movara-compare", b));

export async function createSession(secret: string, now = Date.now()) {
  const exp = String(now + SESSION_DAYS * 86_400_000);
  return `${exp}.${await hmac(secret, `session:${exp}`)}`;
}
export async function verifySession(token: string | undefined, secret: string, now = Date.now()) {
  const [exp, sig] = (token ?? "").split(".");
  if (!exp || !sig || !(Number(exp) > now)) return false;
  return same(sig, await hmac(secret, `session:${exp}`));
}
export async function bearerOk(header: string | null, secret: string | undefined) {
  if (!secret || secret.length < 16 || !header?.startsWith("Bearer ")) return false;
  return secretEquals(header.slice(7), secret);
}
