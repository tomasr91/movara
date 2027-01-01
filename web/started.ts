import type { Session } from "@/lib/domain/session-brief";
import { APP_ID } from "./app-id";

/** Ben je net begonnen, dan brengt de knop op Home je meteen terug naar je training in plaats van naar het scherm ervoor. */
const HOURS = 3, key = (s: Session) => `${APP_ID}:begonnen-${s}`;
export const markStarted = (s: Session) => localStorage.setItem(key(s), String(Date.now()));
export const justStarted = (s: Session) => Date.now() - Number(localStorage.getItem(key(s)) ?? 0) < HOURS * 3_600_000;
