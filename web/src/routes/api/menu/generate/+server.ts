import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { fetchAllTagsByRecipe } from '$lib/server/queries';
import type { Category, RecipeWithRelations } from '$lib/types';
import type { RequestHandler } from './$types';

const menuSchema = z.object({
	categories: z.array(z.string()).min(1),
	count: z.number().min(1).max(5).default(1)
});

export const POST: RequestHandler = async ({ request, platform }) => {
	const body = await request.json();
	const parsed = menuSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const db = getDb(platform!.env.DB);
	const placeholders = parsed.data.categories.map(() => '?').join(',');
	const { rows: categoryRows } = await db.execute({
		sql: `SELECT * FROM categories WHERE slug IN (${placeholders})`,
		args: parsed.data.categories
	});
	if (categoryRows.length === 0) error(400, 'No valid categories found');

	const categories = categoryRows as unknown as Category[];
	const tagsByRecipe = await fetchAllTagsByRecipe(db);
	const recipesByCategory = new Map<string, RecipeWithRelations[]>();

	for (const category of categories) {
		const { rows: recipeRows } = await db.execute({
			sql: 'SELECT * FROM recipes WHERE category_id = ?',
			args: [category.id]
		});
		if (recipeRows.length === 0) continue;

		recipesByCategory.set(
			category.slug,
			recipeRows.map((r) => ({
				...(r as unknown as RecipeWithRelations),
				category,
				tags: tagsByRecipe.get(r.id as string) ?? [],
				author: null
			}))
		);
	}

	const orderMap = new Map(categories.map((c) => [c.slug, c.display_order]));
	const menus: RecipeWithRelations[][] = [];

	for (let i = 0; i < parsed.data.count; i++) {
		const menu: RecipeWithRelations[] = [];
		for (const category of categories) {
			const categoryRecipes = recipesByCategory.get(category.slug);
			if (categoryRecipes && categoryRecipes.length > 0) {
				menu.push(categoryRecipes[Math.floor(Math.random() * categoryRecipes.length)]);
			}
		}
		menu.sort(
			(a, b) => (orderMap.get(a.category.slug) ?? 0) - (orderMap.get(b.category.slug) ?? 0)
		);
		menus.push(menu);
	}

	return json({ menus, generated_at: new Date().toISOString() });
};
