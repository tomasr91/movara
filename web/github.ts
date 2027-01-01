/** Het kleine stukje GitHub dat nodig is om in een privé-repo te bewaren. */
/** `repo` is naam/repo, of naam/repo/map als twee mensen één repo delen. De map staat dan in personen/. */
export type Repo = { repo: string; token: string };
export const folderOf = (repo: string): string | null => repo.split("/")[2] ?? null;
export class SyncError extends Error {}
const API = (import.meta.env.VITE_GITHUB_URL as string | undefined) ?? "https://api.github.com";

export function toBase64(b: Uint8Array) { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
export const fromBase64 = (t: string) => Uint8Array.from(atob(t.replace(/\s/g, "")), (c) => c.charCodeAt(0));

export function github({ repo: full, token }: Repo) {
  const repo = full.split("/").slice(0, 2).join("/"), folder = folderOf(full), root = folder ? `/contents/personen/${folder}/` : "/contents/";
  const call = async (method: string, path: string, body?: object) => {
    let r: Response;
    try { r = await fetch(`${API}/repos/${repo}${path}`, { method, cache: "no-store", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000) }); }
    catch { throw new SyncError("Geen verbinding met GitHub. Movara probeert het later opnieuw."); }
    if (r.status === 401) throw new SyncError("De sleutel is ongeldig of verlopen. Maak een nieuwe en koppel opnieuw.");
    if (r.status === 429 || (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0")) throw new SyncError("GitHub vraagt om even te wachten. Movara probeert het later opnieuw.");
    if (r.status === 403) throw new SyncError("De sleutel mag dit niet. Geef hem bij Contents de rechten Read and write.");
    return { status: r.status, json: (await r.json().catch(() => null)) as Record<string, unknown> | null };
  };
  const fail = (what: string, status: number) => new SyncError(`${what} is niet gelukt (GitHub gaf code ${status}).`);
  return {
    async check() {
      const r = await call("GET", "");
      if (r.status === 404) throw new SyncError("Deze repo bestaat niet, of de sleutel heeft er geen toegang toe.");
      if (r.status !== 200) throw fail("Verbinden", r.status);
      if (r.json?.private !== true) throw new SyncError("Deze repo is openbaar. Je gegevens horen in een privé-repo.");
    },
    async read(path: string): Promise<{ sha: string; bytes: Uint8Array } | null> {
      const r = await call("GET", `${root}${path}`);
      if (r.status === 404) return null;
      if (r.status !== 200) throw fail("Ophalen", r.status);
      const sha = String(r.json?.sha);
      if (r.json?.encoding === "base64" && r.json.content) return { sha, bytes: fromBase64(String(r.json.content)) };
      // Vanaf 1 MB staat de inhoud alleen in de blob.
      const b = await call("GET", `/git/blobs/${sha}`);
      if (b.status !== 200) throw fail("Ophalen", b.status);
      return { sha, bytes: fromBase64(String(b.json?.content)) };
    },
    async list(dir: string): Promise<{ name: string; sha: string }[]> {
      const r = await call("GET", `${root}${dir}`);
      if (r.status === 404) return [];
      if (r.status !== 200 || !Array.isArray(r.json)) throw fail("Ophalen", r.status);
      return r.json as { name: string; sha: string }[];
    },
    /** null = iemand anders schreef er net tussendoor. */
    async write(path: string, bytes: Uint8Array, sha: string | undefined, message: string): Promise<string | null> {
      const r = await call("PUT", `${root}${path}`, { message, content: toBase64(bytes), ...(sha ? { sha } : {}) });
      if (r.status === 200 || r.status === 201) return String((r.json?.content as { sha?: string } | undefined)?.sha);
      if (r.status === 409 || r.status === 422) return null;
      throw r.status === 404 ? new SyncError("De sleutel mag niet schrijven in deze repo. Geef hem bij Contents de rechten Read and write.") : fail("Bewaren", r.status);
    },
    async remove(path: string, sha: string, message: string) { const r = await call("DELETE", `${root}${path}`, { message, sha }); if (![200, 404, 409].includes(r.status)) throw fail("Opruimen", r.status); },
  };
}
