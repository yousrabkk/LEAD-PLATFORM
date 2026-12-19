import crypto from "node:crypto";
import postgres from "postgres";
import { cache } from "react";
import type { DB } from "./types";

/**
 * Persistence layer: Supabase Postgres (schema `app`, see supabase/migrations).
 * read() loads a snapshot; mutate() loads, applies a synchronous change and saves
 * only the rows that changed, all inside one locked transaction.
 */
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

type Row = Record<string, unknown> & { id: string };
type Collection = "lcs" | "users" | "campaigns" | "leads" | "events" | "interactions" | "statusHistory" | "assignments" | "audit";

// Parents before children: rows are saved in this order and deleted in reverse.
const TABLES: { key: Collection; table: string; cols: string[] }[] = [
  { key: "lcs", table: "lcs", cols: ["id", "name", "city", "cities", "email", "active"] },
  { key: "users", table: "users", cols: ["id", "name", "email", "passwordHash", "role", "lcId", "active", "createdAt"] },
  { key: "campaigns", table: "campaigns", cols: ["id", "name", "slug", "location", "startDate", "endDate", "lcId", "active", "createdAt"] },
  { key: "leads", table: "leads", cols: ["id", "ref", "clientId", "firstName", "lastName", "email", "phone", "phoneKey", "age", "city", "lcPref", "interests", "heardFrom", "campaignId", "source", "lcId", "routedBy", "status", "createdAt", "updatedAt", "firstContactAt", "consentAt", "assignedEpmId", "followUpAt", "demo"] },
  { key: "events", table: "events", cols: ["id", "title", "date", "location", "university", "campaignId", "lcId", "status", "organizers", "participants", "documentLinks", "expectedAttendance", "confirmedAttendance", "actualAttendance", "universityClub", "representativeName", "representativeContact", "communicationOwnerId", "checklist", "tasks", "coordinationUpdates", "notes", "createdAt", "updatedAt"] },
  { key: "interactions", table: "interactions", cols: ["id", "leadId", "userId", "userName", "type", "notes", "createdAt"] },
  { key: "statusHistory", table: "status_history", cols: ["id", "leadId", "from", "to", "by", "at"] },
  { key: "assignments", table: "assignments", cols: ["id", "leadId", "lcId", "rule", "by", "at"] },
  { key: "audit", table: "audit", cols: ["id", "actor", "action", "entity", "detail", "at"] },
];
const TIMESTAMPS = ["createdAt", "updatedAt", "firstContactAt", "consentAt", "at"];

const globalForSql = globalThis as unknown as { sql?: postgres.Sql };
function client() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  // Supabase's transaction-mode pooler needs prepare: false, and pipelined queries can hang on it.
  return (globalForSql.sql ??= postgres(url, { ssl: "require", prepare: false, max_pipeline: 1, max: 5 }));
}

// One statement, so every table comes from the same snapshot in a single round trip.
const SNAPSHOT = `select json_build_object(
  'meta', (select json_build_object('secret', secret, 'version', 1) from app.meta),
  'settings', (select json_build_object('interestRoutes', "interestRoutes", 'stories', stories) from app.settings),
  ${TABLES.map((t) => `'${t.key}', (select coalesce(json_agg(to_jsonb(x) - 'seq' order by x.seq), '[]') from app.${t.table} x)`).join(",\n  ")}
) as db`;

async function load(sql: postgres.Sql): Promise<DB> {
  const [{ db }] = await sql.unsafe(SNAPSHOT);
  for (const { key } of TABLES) {
    for (const row of db[key]) {
      for (const col of TIMESTAMPS) if (row[col]) row[col] = new Date(row[col]).toISOString();
    }
  }
  return db as DB;
}

export const read = cache((): Promise<DB> => load(client()));

const serialize = (row: Row, cols: string[]) => JSON.stringify(cols.map((c) => row[c] ?? null));
const quote = (c: string) => `"${c}"`;

export async function mutate<T>(fn: (db: DB) => T): Promise<T> {
  return (await client().begin(async (tx) => {
    const sql = tx as unknown as postgres.Sql;
    // Serializes writers across all app instances, so read-modify-write cannot lose updates.
    await sql`select pg_advisory_xact_lock(hashtext('app.mutate'))`;
    const db = await load(sql);
    const before = new Map(TABLES.map((t) => [t.key, new Map((db[t.key] as unknown as Row[]).map((r) => [r.id, serialize(r, t.cols)]))]));
    const settingsBefore = JSON.stringify(db.settings);

    const out = fn(db);

    for (const { key, table, cols } of TABLES) {
      const old = before.get(key)!;
      const changed = (db[key] as unknown as Row[]).filter((r) => old.get(r.id) !== serialize(r, cols));
      if (!changed.length) continue;
      const list = cols.map(quote).join(",");
      const set = cols.filter((c) => c !== "id").map((c) => `${quote(c)} = excluded.${quote(c)}`).join(",");
      await sql.unsafe(
        `insert into app.${table} (${list}) select ${list} from jsonb_populate_recordset(null::app.${table}, $1::text::jsonb) on conflict (id) do update set ${set}`,
        [JSON.stringify(changed)],
      );
    }
    for (const { key, table } of [...TABLES].reverse()) {
      const kept = new Set((db[key] as unknown as Row[]).map((r) => r.id));
      const gone = [...before.get(key)!.keys()].filter((id) => !kept.has(id));
      if (gone.length) await sql.unsafe(`delete from app.${table} where id in (select jsonb_array_elements_text($1::text::jsonb)::uuid)`, [JSON.stringify(gone)]);
    }
    if (JSON.stringify(db.settings) !== settingsBefore) {
      await sql`update app.settings set "interestRoutes" = ${JSON.stringify(db.settings.interestRoutes)}::text::jsonb, stories = ${JSON.stringify(db.settings.stories)}::text::jsonb`;
    }
    return out;
  })) as T;
}

export function audit(db: DB, actor: string, action: string, entity: string, detail = "") {
  db.audit.push({ id: uid(), actor, action, entity, detail, at: now() });
}
