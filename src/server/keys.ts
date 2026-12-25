import "server-only";
/** Waar de AI-sleutel vandaan komt. De versie zonder server (web/) vervangt dit bestand. */
export const anthropicKey = () => process.env.ANTHROPIC_API_KEY;
export const anthropicOptions = () => ({});
export const KEY_MISSING = "Nog geen ANTHROPIC_API_KEY ingesteld op de server";
export const KEY_HOW = "Voeg op de server een ANTHROPIC_API_KEY toe";
export const KEY_INVALID = "De API-sleutel van Anthropic werkt niet. Controleer ANTHROPIC_API_KEY.";
