import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import type { RequestHandler } from './$types';

const favoriteSchema = z.object({ recipe_id: z.string().uuid() });

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	const body = await request.json();
	const parsed = favoriteSchema.safeParse(body);
	if (!parsed.success) return json({ error: parsed.error.issues[0].message }, { status: 400 });

	const db = getDb(platform!.env.DB);
	const recipe = await db.execute({
		sql: 'SELECT id FROM recipes WHERE id = ?',
		args: [parsed.data.recipe_id]
	});
	if (recipe.rows.length === 0) return json({ error: 'Recipe not found' }, { status: 404 });

	// Déjà en favoris -> pas d'erreur.
	await db.execute({
		sql: 'INSERT OR IGNORE INTO favorite_recipes (user_id, recipe_id) VALUES (?, ?)',
		args: [locals.user!.id, parsed.data.recipe_id]
	});

	return json({ message: 'Added to favorites' });
};

export const DELETE: RequestHandler = async ({ request, locals, platform }) => {
	const body = await request.json();
	const parsed = favoriteSchema.safeParse(body);
	if (!parsed.success) return json({ error: parsed.error.issues[0].message }, { status: 400 });

	await getDb(platform!.env.DB).execute({
		sql: 'DELETE FROM favorite_recipes WHERE user_id = ? AND recipe_id = ?',
		args: [locals.user!.id, parsed.data.recipe_id]
	});

	return json({ message: 'Removed from favorites' });
};
