import type { Transaction } from "@electric-sql/pglite";
import { getTableColumns } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { schema as s } from "@/db";
import type { Doc, Docs } from "@/lib/domain/merge";
import { rebuildRecords } from "@/server/records";
import { stableId } from "@/lib/uuid";
import { db, pg, SCHEMA } from "./db";

/** Eén bestand met alle eigen gegevens. Per onderdeel de rij uit de tabel, met wat eraan vastzit. */
export type Dump = { app: "movara"; schema: number; docs: Docs };
export const OWN = stableId("profiel");

type Child = { t: PgTable; sql: string; clear?: string };
type Root = { t: PgTable; pk: string[]; owner?: string; where?: string; kids?: Child[]; row?: string };
const kid = (t: PgTable, fk: string): Child => ({ t, sql: `select x.${fk} as k, to_jsonb(x) as r from ${name(t)} x where x.${fk} = any($1::uuid[]) order by to_jsonb(x)::text`, clear: `delete from ${name(t)} where ${fk} = any($1::uuid[])` });
const name = (t: PgTable) => getTableConfig(t).name;
const day = ["profile_id", "local_date"];
/** Volgorde: eerst waar anderen naar verwijzen. Een lopende training en persoonlijke records (berekend) blijven weg. */
const ROOTS: Root[] = [
  { t: s.userProfiles, pk: ["id"], owner: "id" }, { t: s.userSettings, pk: ["profile_id"] }, { t: s.activityTypes, pk: ["id"] }, { t: s.activitySources, pk: ["id"] },
  { t: s.exercises, pk: ["id"], kids: [kid(s.exerciseMuscleGroups, "exercise_id")] }, { t: s.foods, pk: ["id"] },
  { t: s.activities, pk: ["id"], kids: [kid(s.activityMetrics, "activity_id")] }, { t: s.workoutPlans, pk: ["id"], kids: [kid(s.workoutPlanExercises, "plan_id")] },
  { t: s.workouts, pk: ["id"], where: "x.status = 'completed'", kids: [kid(s.workoutExercises, "workout_id"), { t: s.workoutSets, sql: "select e.workout_id as k, to_jsonb(x) as r from workout_sets x join workout_exercises e on e.id = x.workout_exercise_id where e.workout_id = any($1::uuid[]) order by x.workout_exercise_id, x.set_number" }] },
  { t: s.userGoals, pk: ["id"] }, { t: s.activityGoals, pk: ["id"] }, { t: s.dailyMovement, pk: day }, { t: s.foodFavorites, pk: ["profile_id", "food_id"] },
  { t: s.meals, pk: ["id"], kids: [kid(s.mealItems, "meal_id")] }, { t: s.mealEntries, pk: ["id"] }, { t: s.dailyNutrition, pk: day }, { t: s.bodyWeights, pk: ["id"] }, { t: s.bodyMeasurements, pk: ["id"] },
  { t: s.progressPhotos, pk: ["id"], row: "to_jsonb(x) - 'data'" }, { t: s.recoveryLogs, pk: day }, { t: s.sleepRecords, pk: day }, { t: s.strengthTests, pk: ["profile_id", "exercise_id", "local_date"] },
  { t: s.coachInsights, pk: ["id"] }, { t: s.coachRecommendations, pk: ["id"], kids: [kid(s.coachEvaluations, "recommendation_id")] }, { t: s.coachMessages, pk: ["id"] },
];
const byName = new Map(ROOTS.map((r) => [name(r.t), r]));
const PHOTO = name(s.progressPhotos);
export const photoIds = (d: Docs) => Object.keys(d).filter((k) => k.startsWith(`${PHOTO}/`)).map((k) => k.slice(PHOTO.length + 1));

export async function dump(): Promise<Dump> {
  const docs: Docs = {};
  await pg.transaction(async (tx) => {
    for (const r of ROOTS) {
      const n = name(r.t), rows = (await tx.query<{ r: Doc }>(`select ${r.row ?? "to_jsonb(x)"} as r from ${n} x where x.${r.owner ?? "profile_id"} = $1 ${r.where ? `and ${r.where}` : ""} order by ${r.pk.map((c) => `x.${c}`).join(", ")}`, [OWN])).rows.map((x) => x.r);
      const keyed = rows.map((row) => [`${n}/${r.pk.filter((c) => c !== "profile_id" || r.pk.length === 1).map((c) => row[c]).join("/")}`, { row } as Doc] as const);
      if (r.kids && rows.length) {
        const by = new Map(keyed.map(([, d]) => [(d.row as Doc).id, d]));
        for (const k of r.kids) for (const c of (await tx.query<{ k: string; r: Doc }>(k.sql, [[...by.keys()]])).rows) { const d = by.get(c.k)!; ((d[name(k.t)] ??= []) as Doc[]).push(c.r); }
      }
      for (const [k, d] of keyed) docs[k] = d;
    }
  });
  return { app: "movara", schema: SCHEMA, docs };
}

async function insert(tx: Transaction, t: PgTable, rows: Doc[], pk?: string[]) {
  const known = Object.values(getTableColumns(t)).map((c) => c.name), groups = new Map<string, Doc[]>();
  // Rijen met dezelfde velden samen. Een ontbrekend veld krijgt zo de standaardwaarde.
  for (const r of rows) { const k = known.filter((c) => c in r).join(","); (groups.get(k) ?? groups.set(k, []).get(k)!).push(r); }
  for (const [cols, list] of groups) for (let i = 0; i < list.length; i += 500) {
    const set = pk && cols.split(",").filter((c) => !pk.includes(c)).map((c) => `${c} = excluded.${c}`).join(", ");
    await tx.query(`insert into ${name(t)} (${cols}) select ${cols} from jsonb_populate_recordset(null::${name(t)}, $1::jsonb) ${pk ? `on conflict (${pk.join(",")}) do ${set ? `update set ${set}` : "nothing"}` : ""}`, [JSON.stringify(list.slice(i, i + 500))]);
  }
}
async function step(tx: Transaction, run: () => Promise<void>) {
  await tx.exec("savepoint s");
  try { await run(); await tx.exec("release savepoint s"); return true; } catch (e) { await tx.exec("rollback to savepoint s"); console.warn("[samenvoegen]", (e as Error).message); return false; }
}
/** Voert wijzigingen door. Past één onderdeel niet, dan blijft dat zoals het was. Geeft terug wat is overgeslagen. */
export async function apply({ put, del }: { put: Docs; del: string[] }, photos: Record<string, string> = {}): Promise<string[]> {
  const skipped: string[] = [], split = (k: string) => [k.slice(0, k.indexOf("/")), k.slice(k.indexOf("/") + 1)] as const;
  await pg.transaction(async (tx) => {
    for (const r of [...ROOTS].reverse()) for (const k of del.filter((x) => split(x)[0] === name(r.t))) {
      const v = split(k)[1].split("/"), cols = r.pk.length === 1 ? r.pk : r.pk.filter((c) => c !== "profile_id");
      if (r.t === s.userProfiles || r.t === s.userSettings) continue;
      if (!(await step(tx, async () => { await tx.query(`delete from ${name(r.t)} where ${cols.map((c, i) => `${c}::text = $${i + 1}`).join(" and ")} and profile_id = '${OWN}'`, v); }))) skipped.push(k);
    }
    for (const r of ROOTS) {
      const list = Object.entries(put).filter(([k]) => split(k)[0] === name(r.t));
      if (!list.length) continue;
      const write = async (docs: Doc[]) => {
        const rows = docs.map((d) => d.row as Doc).map((row) => (r.t === s.progressPhotos && photos[row.id as string] ? { ...row, data: photos[row.id as string] } : row));
        if (rows.some((x) => x[r.owner ?? "profile_id"] !== OWN)) throw new Error("hoort niet bij dit profiel");
        await insert(tx, r.t, rows, r.pk);
        const ids = rows.map((x) => x.id);
        for (const k of r.kids ?? []) if (k.clear) await tx.query(k.clear, [ids]);
        for (const k of r.kids ?? []) await insert(tx, k.t, docs.flatMap((d) => (d[name(k.t)] as Doc[] | undefined) ?? []));
      };
      if (!(await step(tx, () => write(list.map(([, d]) => d))))) for (const [k, d] of list) if (!(await step(tx, () => write([d])))) skipped.push(k);
    }
  });
  await db.transaction((tx) => rebuildRecords(tx as never, OWN));
  return skipped;
}

const hex = (b: Uint8Array) => { let o = "\\x"; for (const x of b) o += x.toString(16).padStart(2, "0"); return o; };
export const toHex = hex;
export async function photoData(id: string): Promise<Uint8Array | null> { return (await pg.query<{ data: Uint8Array }>("select data from progress_photos where id = $1 and profile_id = $2", [id, OWN])).rows[0]?.data ?? null; }

/** Controleert een back-up of een stand uit GitHub. */
export function parseDump(text: string): Dump {
  let d: Dump;
  try { d = JSON.parse(text) as Dump; } catch { throw new Error("Dit bestand is beschadigd."); }
  if (d?.app !== "movara" || !d.docs || typeof d.docs !== "object" || !Object.keys(d.docs).every((k) => byName.has(k.slice(0, k.indexOf("/"))) && !!(d.docs[k] as Doc | null)?.row)) throw new Error("Dit is geen back-up van Movara.");
  if (d.schema > SCHEMA) throw new Error("Deze gegevens komen uit een nieuwere versie van Movara. Sluit de app en open hem opnieuw.");
  return d;
}
