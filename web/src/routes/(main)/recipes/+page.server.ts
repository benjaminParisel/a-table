import { getDb } from '$lib/server/db';
import { fetchAllTagsByRecipe } from '$lib/server/queries';
import type { Category, RecipeWithRelations } from '$lib/types';
import type { PageServerLoad } from './$types';

// Slice initial : liste complète, pas encore de filtres/pagination (cf.
// inventaire fonctionnel issue #4 — à ajouter dans une prochaine étape).
export const load: PageServerLoad = async ({ platform }) => {
	const db = getDb(platform!.env.DB);

	const [recipesResult, categoriesResult, tagsByRecipe] = await Promise.all([
		db.execute('SELECT * FROM recipes ORDER BY created_at DESC'),
		db.execute('SELECT * FROM categories ORDER BY display_order'),
		fetchAllTagsByRecipe(db)
	]);

	const categoryById = new Map(
		categoriesResult.rows.map((c) => [c.id as string, c as unknown as Category])
	);

	const recipes: RecipeWithRelations[] = recipesResult.rows.map((r) => ({
		...(r as unknown as RecipeWithRelations),
		category: categoryById.get(r.category_id as string) as Category,
		tags: tagsByRecipe.get(r.id as string) ?? [],
		author: null
	}));

	return { recipes };
};
