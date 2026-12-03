import { getCloudflareContext } from "@opennextjs/cloudflare";

interface Query {
  sql: string;
  args?: unknown[];
}

interface ExecuteResult {
  rows: Record<string, unknown>[];
  rowsAffected: number;
}

function d1(): D1Database {
  return getCloudflareContext().env.DB;
}

async function runOne(query: Query): Promise<ExecuteResult> {
  const result = await d1()
    .prepare(query.sql)
    .bind(...(query.args ?? []))
    .all();
  return {
    rows: result.results as Record<string, unknown>[],
    rowsAffected: result.meta.changes ?? 0,
  };
}

// Même forme d'appel que l'ancien client libSQL (lib/turso/client.ts) pour
// minimiser le diff du portage CF-2 : getDb().execute(...)/.batch([...]).
export type Db = ReturnType<typeof getDb>;

export function getDb() {
  return {
    execute: (query: string | Query) =>
      runOne(typeof query === "string" ? { sql: query } : query),

    batch: async (queries: Query[]): Promise<ExecuteResult[]> => {
      const db = d1();
      const statements = queries.map((q) => db.prepare(q.sql).bind(...(q.args ?? [])));
      const results = await db.batch(statements);
      return results.map((r) => ({
        rows: r.results as Record<string, unknown>[],
        rowsAffected: r.meta.changes ?? 0,
      }));
    },
  };
}
