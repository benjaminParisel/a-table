import { getDb } from '$lib/server/db';
import type { LayoutServerLoad } from './$types';

// Favoris de l'utilisateur courant, chargés une fois par groupe de layout
// (main) et partagés par toutes les cartes recette affichées (liste,
// recherche, favoris, menu) — remplace le FavoritesProvider côté client de
// l'app Next.js, ici calculé côté serveur.
export const load: LayoutServerLoad = async ({ locals, platform }) => {
	const db = getDb(platform!.env.DB);
	const { rows } = await db.execute({
		sql: 'SELECT recipe_id FROM favorite_recipes WHERE user_id = ?',
		args: [locals.user!.id]
	});
	const favoriteIds = new Set(rows.map((r) => r.recipe_id as string));

	return { favoriteIds };
};
