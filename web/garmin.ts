/** Garmin laat een webpagina niet rechtstreeks ophalen. Dat doet de privé-repo (data-repo/garmin.mjs), zie sync.ts. */
export const garminConfigured = () => false;
export async function syncGarmin(): Promise<string> { throw new Error("Garmin loopt via je privé-repo."); }
