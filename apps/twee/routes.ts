/** De schermen van deze app: de map is het adres. Een scherm dat alleen doorverwijst is gelijk aan dat van Movara; vervang het bestand om het eigen te maken. */
export const routes = Object.fromEntries(Object.entries(import.meta.glob("./pages/**/page.tsx")).map(([f, load]) => [f.replace("./pages", ""), load]));
