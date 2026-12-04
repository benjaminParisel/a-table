import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';

const MAX_SIZE = 5 * 1024 * 1024; // 5 Mo

// Upload d'image côté serveur, vers R2 (binding RECIPE_IMAGES). Servie
// ensuite via /api/images/[...key] — même origine, pas de domaine externe.
export const POST: RequestHandler = async ({ request, platform }) => {
	const formData = await request.formData();
	const file = formData.get('file');

	if (!(file instanceof File)) error(400, 'Fichier manquant');
	if (!file.type.startsWith('image/')) error(400, 'Le fichier doit être une image');
	if (file.size > MAX_SIZE) error(400, "L'image ne doit pas dépasser 5 Mo");

	const fileExt = file.name.split('.').pop();
	const key = `recipes/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

	await platform!.env.RECIPE_IMAGES.put(key, await file.arrayBuffer(), {
		httpMetadata: { contentType: file.type }
	});

	// Chemin relatif (pas d'URL absolue) : fonctionne quel que soit le domaine.
	return json({ url: `/api/images/${key}` });
};

const deleteSchema = z.object({ url: z.string().min(1) });

export const DELETE: RequestHandler = async ({ request, platform }) => {
	const body = await request.json();
	const parsed = deleteSchema.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0].message);

	const pathname = parsed.data.url.startsWith('/')
		? parsed.data.url
		: new URL(parsed.data.url).pathname;
	const key = pathname.replace(/^\/api\/images\//, '');
	if (key) await platform!.env.RECIPE_IMAGES.delete(key);

	return json({ success: true });
};
