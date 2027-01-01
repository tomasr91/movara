/** Kalenderlogica op 'YYYY-MM-DD'-strings. Weken beginnen op maandag. */
const DAY = 86_400_000;

const toUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const isDay = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toUtc(s)) && fromUtc(toUtc(s)) === s;
export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((toUtc(a) - toUtc(b)) / DAY);
/** 1 = maandag, 7 = zondag. */
export const isoWeekday = (d: string) => new Date(toUtc(d)).getUTCDay() || 7;
export const weekStart = (d: string) => addDays(d, 1 - isoWeekday(d));
export const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const yearStart = (d: string) => `${d.slice(0, 4)}-01-01`;
export function addMonths(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m - 1 + n, Math.min(day, last)));
}
export const daysInMonth = (d: string) => diffDays(addMonths(monthStart(d), 1), monthStart(d));

export function isoWeek(d: string) {
  const thursday = addDays(weekStart(d), 3);
  return { year: Number(thursday.slice(0, 4)), week: Math.floor(diffDays(thursday, yearStart(thursday)) / 7) + 1 };
}

/** Kalenderdag in een tijdzone. */
export function dayInZone(at: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}
export function timeInZone(at: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
}

/** Lokale dag + tijd naar een absoluut tijdstip, ook rond de zomertijdwissel. */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const wanted = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      }).formatToParts(new Date(guess)).map((p) => [p.type, p.value]),
    );
    const shown = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
    if (shown === wanted) break;
    guess += wanted - shown;
  }
  return new Date(guess);
}
const WEEKDAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
export const weekdayShort = (d: string) => WEEKDAYS[isoWeekday(d) - 1];

/** Per bron wanneer er is opgehaald. De oudste telt: loopt één bron achter, dan is niet alles bij. */
export function lastFetched(stamps: Record<string, unknown>): string | null {
  return Object.values(stamps).filter((x): x is string => typeof x === "string" && !Number.isNaN(Date.parse(x))).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}
