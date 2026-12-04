import { getDb } from '$lib/server/db';
import { loadFavoriteMenu } from '$lib/server/menu';
import type { Category } from '$lib/types';
import type { PageServerLoad } from './$types';

interface CategoryWithCount extends Category {
	recipe_count: number;
}

export const load: PageServerLoad = async ({ locals, platform }) => {
	const db = getDb(platform!.env.DB);

	const [categoriesResult, favoriteMenu] = await Promise.all([
		db.execute(
			`SELECT c.*, COUNT(r.id) as recipe_count
			 FROM categories c LEFT JOIN recipes r ON r.category_id = c.id
			 GROUP BY c.id ORDER BY c.display_order`
		),
		loadFavoriteMenu(db, locals.user!.id)
	]);

	const categories: CategoryWithCount[] = categoriesResult.rows.map((c) => ({
		id: c.id as string,
		name: c.name as string,
		slug: c.slug as string,
		display_order: c.display_order as number,
		created_at: c.created_at as string,
		recipe_count: Number(c.recipe_count) || 0
	}));

	return { categories, favoriteMenu };
};
