import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Sert les images de recettes depuis R2. Public (comme l'était le bucket
// Supabase Storage d'origine, puis le bucket R2 côté app Next.js) : pas
// d'auth, juste un lien direct.
export const GET: RequestHandler = async ({ params, platform }) => {
	const object = await platform!.env.RECIPE_IMAGES.get(params.key);
	if (!object) error(404, 'Not found');

	return new Response(object.body, {
		headers: {
			'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
};
