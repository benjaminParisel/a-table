// Portage de lib/db/client.ts (app Next.js). Même forme d'API (execute/batch)
// pour garder la logique SQL des deux apps identique ; seul l'accès au
// binding D1 change (platform.env.DB passé en argument, pas de helper
// getCloudflareContext() — ça n'existe pas hors Next.js/OpenNext).

interface Query {
	sql: string;
	args?: unknown[];
}

interface ExecuteResult {
	rows: Record<string, unknown>[];
	rowsAffected: number;
}

async function runOne(db: D1Database, query: Query): Promise<ExecuteResult> {
	const result = await db
		.prepare(query.sql)
		.bind(...(query.args ?? []))
		.all();
	return {
		rows: result.results,
		rowsAffected: result.meta.changes ?? 0
	};
}

export type Db = ReturnType<typeof getDb>;

export function getDb(db: D1Database) {
	return {
		execute: (query: string | Query) =>
			runOne(db, typeof query === 'string' ? { sql: query } : query),

		batch: async (queries: Query[]): Promise<ExecuteResult[]> => {
			const statements = queries.map((q) => db.prepare(q.sql).bind(...(q.args ?? [])));
			const results = await db.batch(statements);
			return results.map((r) => ({
				rows: r.results as Record<string, unknown>[],
				rowsAffected: r.meta.changes ?? 0
			}));
		}
	};
}
