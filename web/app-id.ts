/**
 * Twee varianten van Movara op hetzelfde webadres delen in de browser één opslag. Elke variant krijgt daarom een eigen naam
 * (VITE_APP_ID bij het bouwen), en die staat voor alles wat op het toestel bewaard wordt. Zonder naam is het "movara".
 */
export const APP_ID = (import.meta.env.VITE_APP_ID as string | undefined) || "movara";
/** De opslag van deze variant, dus niet die van een variant waarvan de naam hetzelfde begint. */
export const mine = (name: string) => name === APP_ID || name.startsWith(`${APP_ID}-`);
