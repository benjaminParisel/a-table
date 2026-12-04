import { getDb } from '$lib/server/db';
import type { Actions, PageServerLoad } from './$types';

interface TagWithCount {
	id: string;
	name: string;
	slug: string;
	created_at: string;
	usage_count: number;
}

export const load: PageServerLoad = async ({ platform }) => {
	const { rows } = await getDb(platform!.env.DB).execute(`
		SELECT t.*, COUNT(rt.recipe_id) as usage_count
		FROM tags t
		LEFT JOIN recipe_tags rt ON rt.tag_id = t.id
		GROUP BY t.id
		ORDER BY t.name
	`);
	return { tags: rows as unknown as TagWithCount[] };
};

export const actions: Actions = {
	delete: async ({ request, platform }) => {
		const formData = await request.formData();
		const id = formData.get('id') as string;
		// ON DELETE CASCADE sur recipe_tags.tag_id supprime les associations.
		await getDb(platform!.env.DB).execute({ sql: 'DELETE FROM tags WHERE id = ?', args: [id] });
		return { success: true };
	}
};
