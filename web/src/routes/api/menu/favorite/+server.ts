import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { loadFavoriteMenu } from '$lib/server/menu';
import type { RequestHandler } from './$types';

const favoriteSchema = z.object({ recipe_ids: z.array(z.string().uuid()).min(1) });

export const GET: RequestHandler = async ({ locals, platform }) => {
	const favorite = await loadFavoriteMenu(getDb(platform!.env.DB), locals.user!.id);
	return json({ data: favorite });
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	const body = await request.json();
	const parsed = favoriteSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const db = getDb(platform!.env.DB);
	const placeholders = parsed.data.recipe_ids.map(() => '?').join(',');
	const { rows: existingRecipes } = await db.execute({
		sql: `SELECT id FROM recipes WHERE id IN (${placeholders})`,
		args: parsed.data.recipe_ids
	});
	if (existingRecipes.length !== parsed.data.recipe_ids.length) {
		error(400, 'Some recipes do not exist');
	}

	const result = await db.execute({
		sql: `INSERT INTO favorite_menus (user_id, recipe_ids, updated_at)
		      VALUES (?, ?, datetime('now'))
		      ON CONFLICT(user_id) DO UPDATE SET
		        recipe_ids = excluded.recipe_ids,
		        updated_at = excluded.updated_at
		      RETURNING *`,
		args: [locals.user!.id, JSON.stringify(parsed.data.recipe_ids)]
	});

	return json({ data: result.rows[0] });
};

export const DELETE: RequestHandler = async ({ locals, platform }) => {
	await getDb(platform!.env.DB).execute({
		sql: 'DELETE FROM favorite_menus WHERE user_id = ?',
		args: [locals.user!.id]
	});
	return json({ success: true });
};
