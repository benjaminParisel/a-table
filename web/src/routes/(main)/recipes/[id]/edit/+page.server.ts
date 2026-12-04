import { error } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import type { Category, Recipe, Tag } from '$lib/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, platform }) => {
	const db = getDb(platform!.env.DB);

	const [recipeResult, tagsResult, categoriesResult, allTagsResult, authorsResult] =
		await Promise.all([
			db.execute({ sql: 'SELECT * FROM recipes WHERE id = ?', args: [params.id] }),
			db.execute({
				sql: 'SELECT t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.recipe_id = ?',
				args: [params.id]
			}),
			db.execute('SELECT * FROM categories ORDER BY display_order'),
			db.execute('SELECT * FROM tags ORDER BY name'),
			db.execute('SELECT id, display_name, email FROM users ORDER BY display_name')
		]);

	const recipeRow = recipeResult.rows[0];
	if (!recipeRow) error(404, 'Recette introuvable');

	const recipe: Recipe & { tags: Tag[] } = {
		...(recipeRow as unknown as Recipe),
		tags: tagsResult.rows as unknown as Tag[]
	};

	return {
		recipe,
		categories: categoriesResult.rows as unknown as Category[],
		tags: allTagsResult.rows as unknown as Tag[],
		authors: authorsResult.rows as unknown as {
			id: string;
			display_name: string | null;
			email: string;
		}[]
	};
};
