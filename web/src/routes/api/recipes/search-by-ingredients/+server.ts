import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { fetchAllTagsByRecipe } from '$lib/server/queries';
import type { Category, IngredientSearchResult, RecipeWithRelations } from '$lib/types';
import type { RequestHandler } from './$types';

const searchSchema = z.object({ ingredients: z.array(z.string().min(1)).min(1) });

const COMBINING_DIACRITICS = /[̀-ͯ]/g;

function normalizeText(text: string): string {
	return text.toLowerCase().normalize('NFD').replace(COMBINING_DIACRITICS, '').trim();
}

function ingredientContains(ingredientLine: string, searchTerm: string): boolean {
	return normalizeText(ingredientLine).includes(normalizeText(searchTerm));
}

export const POST: RequestHandler = async ({ request, platform }) => {
	const body = await request.json();
	const parsed = searchSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const db = getDb(platform!.env.DB);
	const [recipesResult, tagsByRecipe, categoriesResult] = await Promise.all([
		db.execute('SELECT * FROM recipes'),
		fetchAllTagsByRecipe(db),
		db.execute('SELECT * FROM categories')
	]);

	const categoryById = new Map(
		(categoriesResult.rows as unknown as Category[]).map((c) => [c.id, c])
	);

	const results: IngredientSearchResult[] = [];

	for (const recipe of recipesResult.rows) {
		const ingredientsText = recipe.ingredients as string | null;
		if (!ingredientsText) continue;

		const recipeIngredients = ingredientsText.split('\n').filter(Boolean);
		const matchedIngredients = parsed.data.ingredients.filter((searchIngredient) =>
			recipeIngredients.some((line) => ingredientContains(line, searchIngredient))
		);

		if (matchedIngredients.length === parsed.data.ingredients.length) {
			const recipeWithRelations: RecipeWithRelations = {
				...(recipe as unknown as RecipeWithRelations),
				category: categoryById.get(recipe.category_id as string) as Category,
				tags: tagsByRecipe.get(recipe.id as string) ?? [],
				author: null
			};
			results.push({
				recipe: recipeWithRelations,
				matchedIngredients,
				matchCount: matchedIngredients.length
			});
		}
	}

	results.sort((a, b) => {
		const aCount = a.recipe.ingredients?.split('\n').filter(Boolean).length ?? 0;
		const bCount = b.recipe.ingredients?.split('\n').filter(Boolean).length ?? 0;
		return aCount - bCount;
	});

	return json({ data: results });
};
