import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { slugify } from '$lib/utils';
import type { Actions, PageServerLoad } from './$types';

interface CategoryWithCount {
	id: string;
	name: string;
	slug: string;
	display_order: number;
	created_at: string;
	recipe_count: number;
}

export const load: PageServerLoad = async ({ platform }) => {
	const { rows } = await getDb(platform!.env.DB).execute(`
		SELECT c.*, COUNT(r.id) as recipe_count
		FROM categories c
		LEFT JOIN recipes r ON r.category_id = c.id
		GROUP BY c.id
		ORDER BY c.display_order
	`);
	return { categories: rows as unknown as CategoryWithCount[] };
};

const categorySchema = z.object({ name: z.string().min(1).max(100) });

export const actions: Actions = {
	create: async ({ request, platform }) => {
		const formData = await request.formData();
		const parsed = categorySchema.safeParse({ name: formData.get('name') });
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });

		const slug = slugify(parsed.data.name);
		await getDb(platform!.env.DB).execute({
			sql: 'INSERT INTO categories (name, slug) VALUES (?, ?)',
			args: [parsed.data.name, slug]
		});

		return { success: true };
	},

	delete: async ({ request, platform }) => {
		const formData = await request.formData();
		const id = formData.get('id') as string;
		const db = getDb(platform!.env.DB);

		const { rows } = await db.execute({
			sql: 'SELECT COUNT(*) as count FROM recipes WHERE category_id = ?',
			args: [id]
		});
		if ((rows[0]?.count as number) > 0) {
			return fail(400, {
				error: 'Cette catégorie est utilisée par des recettes et ne peut pas être supprimée.'
			});
		}

		await db.execute({ sql: 'DELETE FROM categories WHERE id = ?', args: [id] });
		return { success: true };
	}
};
