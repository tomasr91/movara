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
export const yearStart = (d: string) => `${d.slice(0, 4)}-01-01`;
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

/* ---------------------------------------------------------------- Periodes */

export const PERIODS = ["week", "maand", "kwartaal", "jaar", "alles"] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<Period, string> = { week: "Week", maand: "Maand", kwartaal: "Kwartaal", jaar: "Jaar", alles: "Alles" };
export const PERIOD_DESCRIPTION: Record<Period, string> = {
  week: "deze week, per dag", maand: "laatste 5 weken, per week", kwartaal: "laatste 13 weken, per week",
  jaar: "laatste 12 maanden, per maand", alles: "alle gegevens, per maand",
};
export const parsePeriod = (v: unknown, fallback: Period = "kwartaal"): Period =>
  PERIODS.includes(v as Period) ? (v as Period) : fallback;

export type Bucket = { key: string; start: string; end: string; label: string; long: string };

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const WEEKDAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
export const shortDay = (d: string) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const weekdayShort = (d: string) => WEEKDAYS[isoWeekday(d) - 1];
export const monthShort = (d: string) => MONTHS[Number(d.slice(5, 7)) - 1];

/** Aaneengesloten vakken voor een grafiek; lege weken blijven zichtbaar als nul. */
export function buckets(period: Period, today: string, firstDate?: string | null): Bucket[] {
  if (period === "week") {
    const s = weekStart(today);
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(s, i);
      return { key: d, start: d, end: d, label: weekdayShort(d), long: `${weekdayShort(d)} ${shortDay(d)}` };
    });
  }
  if (period === "maand" || period === "kwartaal") {
    const n = period === "maand" ? 5 : 13;
    const s = weekStart(today);
    return Array.from({ length: n }, (_, i) => {
      const start = addDays(s, -7 * (n - 1 - i));
      return { key: start, start, end: addDays(start, 6), label: shortDay(start), long: `Week ${isoWeek(start).week}, vanaf ${shortDay(start)}` };
    });
  }
  const thisMonth = monthStart(today);
  let start = addMonths(thisMonth, -11);
  if (period === "alles") {
    const f = monthStart(firstDate && firstDate < today ? firstDate : today);
    start = f < addMonths(thisMonth, -5) ? f : addMonths(thisMonth, -5);
  }
  const out: Bucket[] = [];
  for (let m = start; m <= thisMonth; m = addMonths(m, 1)) {
    const y = m.slice(0, 4);
    out.push({ key: m, start: m, end: addDays(addMonths(m, 1), -1), label: monthShort(m) + (m.endsWith("-01-01") ? ` '${y.slice(2)}` : ""), long: `${monthShort(m)} ${y}` });
  }
  return out;
}

export const findBucket = (bs: Bucket[], d: string) => bs.find((b) => d >= b.start && d <= b.end);
