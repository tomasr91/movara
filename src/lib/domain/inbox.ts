import { AIMS, toAims, toBodyAim, type Aims } from "./aims";
import { ACTIVITY_TYPES } from "@/db/reference/activity-types";
import { EXERCISES } from "@/db/reference/exercises";
import type { IncomingActivity } from "@/server/activities";
import { isDuplicate, walkCounts } from "./activity-stats";
import { lastSeen, parseCommit, parseTest, REST_MS, type Machine } from "./commit-parse";
import { dayInZone } from "./dates";
import { trusted, withEasy } from "./fitness";
import { easyHr, toActivity, type Obj } from "./garmin-parse";
import type { CoachData } from "./insights";
import { reportPush, trainingReport, type Part, type Report } from "./report";
import { GOALS, type ActivityRow, type Goal, type LiftSession } from "./types";

/**
 * Het verslag zonder app en zonder database, uit de bestanden die de privé-repo ophaalde. `npm run build:verslag` maakt er
 * data-repo/verslag.mjs van, zodat de pushmelding dezelfde rekenregels gebruikt als de app.
 */
type Garmin = { activities?: Obj[]; zones?: Obj[]; details?: Record<string, Parameters<typeof toActivity>[1]> } | null;
type Commit = { workouts?: Obj[]; strength?: Obj[] } | null;
const rows = (v: unknown) => (Array.isArray(v) ? (v as Obj[]).filter((x) => x && typeof x === "object") : []);
const TYPES = new Map(ACTIVITY_TYPES.map((t) => [t.slug, t])), LIBRARY = new Map(EXERCISES.map((e) => [e.slug, e]));
/** De standaardgrenzen van de app. */
const WALK = { minutes: 20, km: 1.5 };

function exercise(m: Machine) {
  const e = "name" in m ? null : LIBRARY.get(m.slug);
  return { exerciseId: m.slug, exerciseSlug: m.slug, exerciseName: "name" in m ? m.name : (e?.name ?? m.slug), primary: "name" in m ? m.primary : (e?.primary ?? []), secondary: "name" in m ? m.secondary : (e?.secondary ?? []), compound: e?.compound ?? false, incrementKg: e?.increment ?? 2.5, bodyweight: e?.bodyweight ?? false };
}

export type OwnGoals = { goal: Goal; easyHr: number | null; aims: Aims };
/** Je doelen uit `data/movara.json`, zodat het verslag dezelfde doelen volgt als de app. Een oudere versie van dat bestand mist er mogelijk een paar. */
export function ownGoals(docs: Record<string, { row?: Obj }> | undefined): OwnGoals {
  const all = (table: string) => Object.entries(docs ?? {}).flatMap(([k, v]) => (k.startsWith(`${table}/`) && v.row ? [v.row] : [])), row = (table: string) => all(table)[0], n = (v: unknown, or: number) => (typeof v === "number" ? v : or);
  const s = row("user_settings") ?? {}, live = all("user_goals").filter((r) => !r.archived_at), vo2 = live.find((r) => r.kind === "vo2max"), goal = GOALS.find((g) => g === row("user_profiles")?.primary_goal) ?? "muscle";
  return { goal, easyHr: typeof s.easy_hr === "number" ? s.easy_hr : null, aims: toAims({ focusMuscles: Array.isArray(s.focus_muscles) ? s.focus_muscles.map(String) : null, weekStrength: n(s.week_strength, AIMS.strength), weekCardio: n(s.week_cardio, AIMS.cardio), weekMinutes: n(s.week_minutes, AIMS.minutes), maxReps: n(s.max_reps, AIMS.maxReps) }, typeof vo2?.target === "number" ? vo2.target : null, toBodyAim(live as { kind: unknown; target: unknown }[])) };
}

export function fromInbox(garmin: Garmin, commit: Commit, tz: string, now = new Date(), { goal, easyHr: easyUnder, aims }: OwnGoals = ownGoals(undefined)): CoachData {
  const easy = easyHr(rows(garmin?.zones)), parsed = rows(commit?.workouts).map(parseCommit), sessions = parsed.flatMap((x) => (x.session ? [x.session] : []));
  const incoming = [...rows(garmin?.activities).map((a) => toActivity(a, garmin?.details?.[String(a.activityId)], easy)).filter((x): x is IncomingActivity => x !== null), ...parsed.flatMap((x) => x.cardio)];
  const activities: ActivityRow[] = [], kept: { id: string; category: ActivityRow["category"]; startedAt: Date; durationS: number; distanceM: number | null }[] = [];
  for (const a of incoming) {
    const type = TYPES.get(a.typeSlug) ?? TYPES.get("overig")!, one = { id: a.externalId, category: type.category, startedAt: a.startedAt, durationS: a.durationS, distanceM: a.distanceM };
    if (type.daily || (type.category === "walk" && !walkCounts(a, WALK)) || kept.some((k) => isDuplicate(one, k))) continue;
    kept.push(one);
    activities.push({ ...one, startedAt: a.startedAt.toISOString(), date: dayInZone(a.startedAt, tz), typeId: type.slug, typeName: type.name, icon: type.icon, paceUnit: type.pace ?? null, title: a.title, avgHr: a.avgHr, vo2max: a.vo2max, hrZones: a.hrZones, splits: a.splits, gpsOff: a.gpsOff, elevationM: a.elevationM, source: "", volumeKg: null, setCount: null });
  }
  const lifts = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime()).flatMap((s) => s.exercises.map((e): LiftSession => ({
    ...exercise(e.machine), workoutId: s.externalId, activityId: s.externalId, date: dayInZone(s.startedAt, tz), repMin: null, repMax: null, targetRir: null, sets: e.sets.map((x) => ({ ...x, rir: null, isWarmup: false })),
  })));
  // Twee metingen op één dag: de laatste telt.
  const tests = new Map(rows(commit?.strength).map(parseTest).filter((t) => t !== null).sort((a, b) => a.at.getTime() - b.at.getTime()).map((t) => { const e = exercise(t.machine), date = dayInZone(t.at, tz); return [`${e.exerciseId}:${date}`, { exerciseId: e.exerciseId, exerciseSlug: e.exerciseSlug, exerciseName: e.exerciseName, date, kg: t.kg }] as const; }));
  return { today: dayInZone(now, tz), goal, aims, easyHr: easyUnder, activities: withEasy(trusted(activities), easyUnder).sort((a, b) => b.startedAt.localeCompare(a.startedAt)), lifts, tests: [...tests.values()], protein: [], proteinGoal: 0, weights: [], recovery: [] };
}

/** Hoeveel milliseconden een training nog kan doorgaan, of 0. EGYM geeft een training ook al terug terwijl je nog bezig bent. */
export function stillBusy(commit: Commit, now = Date.now()): number { const left = lastSeen(rows(commit?.workouts)) + REST_MS - now; return left > 0 && left <= REST_MS ? left : 0; }

export type Message = { date: string; parts: Part[]; title: string; body: string; url: string };
const message = (r: Report, parts: Part[]): Message => ({ date: r.date, parts: r.parts, ...reportPush(r, parts.length === 1 ? parts[0] : undefined), url: `#/verslag?dag=${r.date}` });
/** Verslagen vanaf `since` waarvan een deel nog niet gemeld is, de oudste eerst. `sent` houdt per dag bij wat er al gemeld is. */
export function newReports(d: CoachData, sent: Record<string, string[]>, since: string): Message[] {
  const days = [...new Set([...d.activities, ...d.lifts].map((x) => x.date))].filter((x) => x >= since && x <= d.today).sort();
  return days.flatMap((date) => { const r = trainingReport(d, date), fresh = r?.parts.filter((p) => !sent[date]?.includes(p)) ?? []; return r && fresh.length ? [message(r, fresh)] : []; });
}
/** Het laatste verslag dat er is, als voorbeeld bij het aanzetten. */
export function lastReport(d: CoachData): Message | null {
  for (const date of [...new Set([...d.activities, ...d.lifts].map((x) => x.date))].filter((x) => x <= d.today).sort().reverse()) { const r = trainingReport(d, date); if (r) return message(r, r.parts); }
  return null;
}
export { addDays } from "./dates";
