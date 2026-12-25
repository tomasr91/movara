/** Sleutels blijven op dit toestel. Ze gaan niet mee in een back-up en niet naar GitHub. */
const K = { ai: "movara:ai-sleutel" };
export const anthropicKey = () => localStorage.getItem(K.ai) ?? undefined;
export const setAnthropicKey = (v: string | null) => { if (v) localStorage.setItem(K.ai, v); else localStorage.removeItem(K.ai); };
export const anthropicOptions = () => ({ apiKey: anthropicKey(), dangerouslyAllowBrowser: true, ...(import.meta.env.VITE_AI_URL ? { baseURL: import.meta.env.VITE_AI_URL as string } : {}) });
export const KEY_MISSING = "Voeg eerst een Anthropic-sleutel toe bij Integraties";
export const KEY_HOW = "Voeg bij Instellingen, Integraties een Anthropic-sleutel toe";
export const KEY_INVALID = "De Anthropic-sleutel werkt niet. Vervang hem bij Instellingen, Integraties.";
