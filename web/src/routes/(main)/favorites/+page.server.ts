import { getDb } from '$lib/server/db';
import { fetchAllTagsByRecipe } from '$lib/server/queries';
import type { Category, RecipeWithRelations } from '$lib/types';
import type { PageServerLoad } from './$types';

// Les favoris sont strictement scopés à l'utilisateur courant via
// favorite_recipes.user_id (data.favoriteIds du layout (main) donne juste
// les ids, on en a besoin ici avec les recettes elles-mêmes).
export const load: PageServerLoad = async ({ locals, platform }) => {
	const db = getDb(platform!.env.DB);

	const favResult = await db.execute({
		sql: 'SELECT recipe_id FROM favorite_recipes WHERE user_id = ?',
		args: [locals.user!.id]
	});
	const recipeIds = favResult.rows.map((r) => r.recipe_id as string);

	if (recipeIds.length === 0) return { recipes: [] as RecipeWithRelations[] };

	const placeholders = recipeIds.map(() => '?').join(',');
	const [recipesResult, tagsByRecipe] = await Promise.all([
		db.execute({
			sql: `SELECT r.*, c.id as cat_id, c.name as cat_name, c.slug as cat_slug,
			             c.display_order as cat_display_order, c.created_at as cat_created_at
			      FROM recipes r JOIN categories c ON c.id = r.category_id
			      WHERE r.id IN (${placeholders})
			      ORDER BY r.created_at DESC`,
			args: recipeIds
		}),
		fetchAllTagsByRecipe(db)
	]);

	const recipes: RecipeWithRelations[] = recipesResult.rows.map((row) => {
		const { cat_id, cat_name, cat_slug, cat_display_order, cat_created_at, ...r } = row;
		const category: Category = {
			id: cat_id as string,
			name: cat_name as string,
			slug: cat_slug as string,
			display_order: cat_display_order as number,
			created_at: cat_created_at as string
		};
		return {
			...(r as unknown as RecipeWithRelations),
			category,
			tags: tagsByRecipe.get(r.id as string) ?? [],
			author: null
		};
	});

	return { recipes };
};
