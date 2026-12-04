import type { Db } from './db';
import { fetchAllTagsByRecipe } from './queries';
import type { Category, FavoriteMenuWithRecipes, RecipeWithRelations } from '$lib/types';

// Partagé entre /api/menu/favorite (GET) et le load de /menu : les deux ont
// besoin du menu favori complet (recettes, catégorie, tags), pas juste des ids.
export async function loadFavoriteMenu(
	db: Db,
	userId: string
): Promise<FavoriteMenuWithRecipes | null> {
	const { rows } = await db.execute({
		sql: 'SELECT * FROM favorite_menus WHERE user_id = ?',
		args: [userId]
	});
	const favorite = rows[0];
	if (!favorite) return null;

	const recipeIds = JSON.parse(favorite.recipe_ids as string) as string[];
	let orderedRecipes: RecipeWithRelations[] = [];

	if (recipeIds.length > 0) {
		const placeholders = recipeIds.map(() => '?').join(',');
		const [recipesResult, tagsByRecipe] = await Promise.all([
			db.execute({
				sql: `SELECT r.*, c.id as cat_id, c.name as cat_name, c.slug as cat_slug,
				             c.display_order as cat_display_order, c.created_at as cat_created_at
				      FROM recipes r JOIN categories c ON c.id = r.category_id
				      WHERE r.id IN (${placeholders})`,
				args: recipeIds
			}),
			fetchAllTagsByRecipe(db)
		]);

		const recipeById = new Map(
			recipesResult.rows.map((row) => {
				const { cat_id, cat_name, cat_slug, cat_display_order, cat_created_at, ...r } = row;
				const category: Category = {
					id: cat_id as string,
					name: cat_name as string,
					slug: cat_slug as string,
					display_order: cat_display_order as number,
					created_at: cat_created_at as string
				};
				const recipe: RecipeWithRelations = {
					...(r as unknown as RecipeWithRelations),
					category,
					tags: tagsByRecipe.get(r.id as string) ?? [],
					author: null
				};
				return [r.id as string, recipe] as const;
			})
		);
		orderedRecipes = recipeIds
			.map((id) => recipeById.get(id))
			.filter((r): r is RecipeWithRelations => Boolean(r));
	}

	return {
		id: favorite.id as string,
		user_id: favorite.user_id as string,
		recipes: orderedRecipes,
		created_at: favorite.created_at as string,
		updated_at: favorite.updated_at as string
	};
}
