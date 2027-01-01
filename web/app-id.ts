import app from "$app/app.config";

/**
 * De apps in deze repo staan op hetzelfde webadres en delen in de browser één opslag. Elke app heeft daarom een eigen naam
 * (`id` in app.config.ts), en die staat voor alles wat op het toestel bewaard wordt.
 */
export const APP_ID = app.id;
/** De opslag van deze app, dus niet die van een app waarvan de naam hetzelfde begint. */
export const mine = (name: string) => name === APP_ID || name.startsWith(`${APP_ID}-`);
