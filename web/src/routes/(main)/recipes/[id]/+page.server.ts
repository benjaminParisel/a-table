import { error, redirect } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import type { Category, Profile, RecipeWithRelations, Tag } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, platform }) => {
	const db = getDb(platform!.env.DB);

	const result = await db.execute({ sql: 'SELECT * FROM recipes WHERE id = ?', args: [params.id] });
	const recipe = result.rows[0];
	if (!recipe) error(404, 'Recette introuvable');

	const [tagsResult, categoriesResult, authorResult] = await Promise.all([
		db.execute({
			sql: 'SELECT t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.recipe_id = ?',
			args: [params.id]
		}),
		db.execute('SELECT * FROM categories'),
		recipe.created_by
			? db.execute({
					sql: 'SELECT id, email, display_name, role, show_images, created_at, updated_at FROM users WHERE id = ?',
					args: [recipe.created_by as string]
				})
			: Promise.resolve({ rows: [] as Record<string, unknown>[], rowsAffected: 0 })
	]);

	const category = (categoriesResult.rows as unknown as Category[]).find(
		(c) => c.id === recipe.category_id
	)!;

	const data: RecipeWithRelations = {
		...(recipe as unknown as RecipeWithRelations),
		category,
		tags: tagsResult.rows as unknown as Tag[],
		author: (authorResult.rows[0] as unknown as Profile) ?? null
	};

	return { recipe: data };
};

export const actions: Actions = {
	delete: async ({ params, platform }) => {
		await getDb(platform!.env.DB).execute({
			sql: 'DELETE FROM recipes WHERE id = ?',
			args: [params.id]
		});
		redirect(303, '/recipes');
	}
};
