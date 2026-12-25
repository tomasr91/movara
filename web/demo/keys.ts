/** De losse demo kent geen sleutels en vraagt er ook niet om. */
export const anthropicKey = (): string | undefined => undefined;
export const setAnthropicKey = () => {};
export const anthropicOptions = () => ({ apiKey: undefined, dangerouslyAllowBrowser: true });
export const KEY_MISSING = "Werkt niet in deze demo, wel in de echte app met een eigen Anthropic-sleutel";
export const KEY_HOW = "Dit kan niet in deze demo, wel in de echte app. Voeg daar een Anthropic-sleutel toe";
export const KEY_INVALID = KEY_MISSING;
