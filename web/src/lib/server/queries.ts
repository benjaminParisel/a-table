// Portage de lib/db/queries.ts (app Next.js).
// D1 limite le nombre de paramètres liés par requête (dépassé par un
// `IN (?,?,?...)` avec un paramètre par recette dès que leur nombre grandit).
// recipe_tags est une petite table : on la charge entière et on groupe en JS,
// plutôt que de filtrer par une liste d'ids dynamique.
import type { Db } from './db';
import type { Tag } from '$lib/types';

export async function fetchAllTagsByRecipe(db: Db): Promise<Map<string, Tag[]>> {
	const { rows } = await db.execute(
		'SELECT rt.recipe_id as recipe_id, t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id'
	);

	const map = new Map<string, Tag[]>();
	for (const row of rows) {
		const { recipe_id, ...tag } = row;
		const key = recipe_id as string;
		if (!map.has(key)) map.set(key, []);
		map.get(key)!.push(tag as unknown as Tag);
	}
	return map;
}
