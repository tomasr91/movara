/** De beginbestanden van PGlite, ingepakt door vite.config.mts. */
export async function demoBundle(): Promise<Blob> {
  const r = await fetch("./assets/pglite.json");
  if (!r.ok) throw new Error(`Laden mislukt: ${r.status}`);
  const packed = Uint8Array.from(atob((await r.json()) as string), (c) => c.charCodeAt(0));
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).blob();
}
