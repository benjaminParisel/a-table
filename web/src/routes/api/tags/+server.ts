import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { slugify } from '$lib/utils';
import type { RequestHandler } from './$types';

const tagSchema = z.object({ name: z.string().min(1).max(100) });

export const GET: RequestHandler = async ({ platform }) => {
	const { rows } = await getDb(platform!.env.DB).execute('SELECT * FROM tags ORDER BY name');
	return json({ data: rows });
};

// Création à la volée : possible par n'importe quel utilisateur connecté,
// pas seulement un admin (cf. formulaire recette et page Profil).
export const POST: RequestHandler = async ({ request, platform }) => {
	const body = await request.json();
	const parsed = tagSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const slug = slugify(parsed.data.name);
	const { rows } = await getDb(platform!.env.DB).execute({
		sql: 'INSERT INTO tags (name, slug) VALUES (?, ?) RETURNING *',
		args: [parsed.data.name, slug]
	});

	return json({ data: rows[0] }, { status: 201 });
};
