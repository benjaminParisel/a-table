import { error, json } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import type { RequestHandler } from './$types';

// ON DELETE CASCADE sur recipe_tags.tag_id supprime les associations.
export const DELETE: RequestHandler = async ({ params, locals, platform }) => {
	if (locals.user?.role !== 'admin') error(403, 'Forbidden');

	await getDb(platform!.env.DB).execute({
		sql: 'DELETE FROM tags WHERE id = ?',
		args: [params.id]
	});
	return json({ success: true });
};
