import { getDb } from '$lib/server/db';
import { fetchAllTagsByRecipe } from '$lib/server/queries';
import type { Category, RecipeWithRelations, Tag } from '$lib/types';
import type { PageServerLoad } from './$types';

// Porté depuis app/(main)/recipes/page.tsx (app Next.js) : filtres reflétés
// dans l'URL (search, categories, tags, prepTimeMax, cookTimeMax, authors),
// construction dynamique du WHERE SQL. Pas de pagination : la liste Next.js
// de référence n'en a pas non plus (ITEMS_PER_PAGE existe dans les constantes
// mais n'est utilisé nulle part côté liste de recettes).
export const load: PageServerLoad = async ({ url, platform }) => {
	const db = getDb(platform!.env.DB);

	const search = url.searchParams.get('search') ?? '';
	const categoriesParam = url.searchParams.get('categories') ?? '';
	const tagsParam = url.searchParams.get('tags') ?? '';
	const prepTimeMax = url.searchParams.get('prepTimeMax') ?? '';
	const cookTimeMax = url.searchParams.get('cookTimeMax') ?? '';
	const authorsParam = url.searchParams.get('authors') ?? '';

	const [categoriesResult, tagsResult, creatorIdsResult] = await Promise.all([
		db.execute('SELECT * FROM categories ORDER BY display_order'),
		db.execute('SELECT * FROM tags ORDER BY name'),
		db.execute('SELECT DISTINCT created_by FROM recipes WHERE created_by IS NOT NULL')
	]);

	const categories = categoriesResult.rows as unknown as Category[];
	const tags = tagsResult.rows as unknown as Tag[];

	// Auteurs dropdown : tous les créateurs de recettes (superset des auteurs
	// filtrés), comme côté Next.js.
	const creatorIds = creatorIdsResult.rows.map((r) => r.created_by as string);

	let authors: { id: string; display_name: string | null; email: string }[] = [];
	if (creatorIds.length > 0) {
		const placeholders = creatorIds.map(() => '?').join(',');
		const authorsResult = await db.execute({
			sql: `SELECT id, display_name, email FROM users WHERE id IN (${placeholders}) ORDER BY display_name`,
			args: creatorIds
		});
		authors = authorsResult.rows as unknown as typeof authors;
	}
	const authorById = new Map(authors.map((a) => [a.id, a]));

	// Construction dynamique du WHERE
	const where: string[] = [];
	const args: (string | number)[] = [];

	if (search) {
		where.push('(title LIKE ? OR ingredients LIKE ?)');
		args.push(`%${search}%`, `%${search}%`);
	}

	if (categoriesParam) {
		const categorySlugs = categoriesParam.split(',');
		const categoryIds = categories.filter((c) => categorySlugs.includes(c.slug)).map((c) => c.id);
		if (categoryIds.length > 0) {
			where.push(`category_id IN (${categoryIds.map(() => '?').join(',')})`);
			args.push(...categoryIds);
		}
	}

	if (prepTimeMax) {
		if (prepTimeMax.endsWith('+')) {
			const minTime = parseInt(prepTimeMax.slice(0, -1));
			where.push('prep_time > ?');
			args.push(minTime);
		} else if (prepTimeMax.includes('-')) {
			const [min, max] = prepTimeMax.split('-').map(Number);
			where.push('prep_time >= ? AND prep_time < ?');
			args.push(min, max);
		}
	}

	if (cookTimeMax) {
		if (cookTimeMax.endsWith('+')) {
			const minTime = parseInt(cookTimeMax.slice(0, -1));
			where.push('cook_time > ?');
			args.push(minTime);
		} else if (cookTimeMax.includes('-')) {
			const [min, max] = cookTimeMax.split('-').map(Number);
			where.push('cook_time >= ? AND cook_time < ?');
			args.push(min, max);
		}
	}

	if (authorsParam) {
		const authorIds = authorsParam.split(',');
		where.push(`created_by IN (${authorIds.map(() => '?').join(',')})`);
		args.push(...authorIds);
	}

	const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
	const recipesResult = await db.execute({
		sql: `SELECT * FROM recipes ${whereClause} ORDER BY created_at DESC`,
		args
	});

	const tagsByRecipe = await fetchAllTagsByRecipe(db);
	const categoryById = new Map(categories.map((c) => [c.id, c]));

	let recipes: RecipeWithRelations[] = recipesResult.rows.map((r) => ({
		...(r as unknown as RecipeWithRelations),
		category: categoryById.get(r.category_id as string) as Category,
		tags: tagsByRecipe.get(r.id as string) ?? [],
		author: (r.created_by
			? (authorById.get(r.created_by as string) ?? null)
			: null) as RecipeWithRelations['author']
	}));

	// Filtre par tags (côté JS, relation many-to-many) — comme côté Next.js.
	if (tagsParam) {
		const tagSlugs = tagsParam.split(',');
		recipes = recipes.filter((r) => tagSlugs.some((slug) => r.tags.some((t) => t.slug === slug)));
	}

	return { recipes, categories, tags, authors };
};
