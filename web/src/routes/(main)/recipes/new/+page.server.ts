import { getDb } from '$lib/server/db';
import type { Category, Tag } from '$lib/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform }) => {
	const db = getDb(platform!.env.DB);
	const [categoriesResult, tagsResult] = await Promise.all([
		db.execute('SELECT * FROM categories ORDER BY display_order'),
		db.execute('SELECT * FROM tags ORDER BY name')
	]);

	return {
		categories: categoriesResult.rows as unknown as Category[],
		tags: tagsResult.rows as unknown as Tag[]
	};
};
