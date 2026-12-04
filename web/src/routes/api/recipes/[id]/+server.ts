import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { slugify } from '$lib/utils';
import type { RequestHandler } from './$types';

const recipeSchema = z.object({
	title: z.string().min(1).max(255),
	description: z.string().nullable().optional(),
	ingredients: z.string().nullable().optional(),
	instructions: z.string().nullable().optional(),
	prep_time: z.number().int().positive().nullable().optional(),
	cook_time: z.number().int().positive().nullable().optional(),
	servings: z.number().int().positive().default(4),
	image_url: z.string().nullable().optional(),
	category_id: z.string().uuid(),
	tag_ids: z.array(z.string().uuid()).optional(),
	created_by: z.string().uuid().optional()
});

export const PUT: RequestHandler = async ({ request, params, platform }) => {
	const body = await request.json();
	const parsed = recipeSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const { tag_ids, created_by, ...recipeData } = parsed.data;
	const db = getDb(platform!.env.DB);

	const currentResult = await db.execute({
		sql: 'SELECT title, slug FROM recipes WHERE id = ?',
		args: [params.id]
	});
	const current = currentResult.rows[0];
	if (!current) error(404, 'Recipe not found');

	let slug = current.slug as string;
	if (recipeData.title !== current.title) {
		slug = slugify(recipeData.title);
		const existing = await db.execute({
			sql: 'SELECT slug FROM recipes WHERE slug = ? AND id != ?',
			args: [slug, params.id]
		});
		if (existing.rows.length > 0) slug = `${slug}-${Date.now()}`;
	}

	const fields = [
		'title = ?',
		'description = ?',
		'ingredients = ?',
		'instructions = ?',
		'prep_time = ?',
		'cook_time = ?',
		'servings = ?',
		'image_url = ?',
		'category_id = ?',
		'slug = ?'
	];
	const args: unknown[] = [
		recipeData.title,
		recipeData.description ?? null,
		recipeData.ingredients ?? null,
		recipeData.instructions ?? null,
		recipeData.prep_time ?? null,
		recipeData.cook_time ?? null,
		recipeData.servings,
		recipeData.image_url ?? null,
		recipeData.category_id,
		slug
	];
	if (created_by) {
		fields.push('created_by = ?');
		args.push(created_by);
	}
	args.push(params.id);

	const result = await db.execute({
		sql: `UPDATE recipes SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ? RETURNING *`,
		args
	});
	const recipe = result.rows[0];

	if (tag_ids !== undefined) {
		await db.batch([
			{ sql: 'DELETE FROM recipe_tags WHERE recipe_id = ?', args: [params.id] },
			...tag_ids.map((tag_id) => ({
				sql: 'INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)',
				args: [params.id, tag_id]
			}))
		]);
	}

	return json({ data: recipe });
};
