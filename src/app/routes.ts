/** De schermen van deze app: de map is het adres. */
export const routes = Object.fromEntries(Object.entries(import.meta.glob("./*/**/page.tsx")).map(([f, load]) => [f.replace(/^\.\/[^/]+/, ""), load]));
