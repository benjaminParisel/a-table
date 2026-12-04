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
	tag_ids: z.array(z.string().uuid()).optional()
});

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	const body = await request.json();
	const parsed = recipeSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const { tag_ids, ...recipeData } = parsed.data;
	const db = getDb(platform!.env.DB);

	let slug = slugify(recipeData.title);
	const existing = await db.execute({
		sql: 'SELECT slug FROM recipes WHERE slug = ?',
		args: [slug]
	});
	if (existing.rows.length > 0) slug = `${slug}-${Date.now()}`;

	const result = await db.execute({
		sql: `INSERT INTO recipes
		        (title, description, ingredients, instructions, prep_time, cook_time,
		         servings, image_url, category_id, created_by, slug)
		      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		      RETURNING *`,
		args: [
			recipeData.title,
			recipeData.description ?? null,
			recipeData.ingredients ?? null,
			recipeData.instructions ?? null,
			recipeData.prep_time ?? null,
			recipeData.cook_time ?? null,
			recipeData.servings,
			recipeData.image_url ?? null,
			recipeData.category_id,
			locals.user!.id,
			slug
		]
	});
	const recipe = result.rows[0];

	if (tag_ids && tag_ids.length > 0) {
		await db.batch(
			tag_ids.map((tag_id) => ({
				sql: 'INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)',
				args: [recipe.id as string, tag_id]
			}))
		);
	}

	return json({ data: recipe }, { status: 201 });
};
