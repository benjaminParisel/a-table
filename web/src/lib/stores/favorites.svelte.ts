// Favoris en mémoire partagée : chargés une fois (setFavoritesContext, dans
// le layout (main)) et partagés par toutes les cartes recette affichées en
// même temps (liste, recherche, favoris, menu), avec mise à jour optimiste
// et revert en cas d'échec — remplace le FavoritesProvider client de l'app
// Next.js.
//
// Context Svelte plutôt qu'un simple état de module : un état de module
// serait partagé entre toutes les requêtes concurrentes sur le même Worker
// (SSR), donc entre utilisateurs différents — le context est ré-instancié
// à chaque rendu de l'arbre de composants (une fois par requête).
import { getContext, setContext } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';

const KEY = Symbol('favorites');

class FavoritesStore {
	ids: SvelteSet<string>;

	constructor(initial: Iterable<string>) {
		this.ids = new SvelteSet(initial);
	}

	has(recipeId: string): boolean {
		return this.ids.has(recipeId);
	}

	async toggle(recipeId: string): Promise<void> {
		const wasFavorite = this.ids.has(recipeId);
		if (wasFavorite) this.ids.delete(recipeId);
		else this.ids.add(recipeId); // optimiste

		try {
			const res = await fetch('/api/favorites', {
				method: wasFavorite ? 'DELETE' : 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ recipe_id: recipeId })
			});
			if (!res.ok) throw new Error();
		} catch {
			if (wasFavorite) this.ids.add(recipeId);
			else this.ids.delete(recipeId);
		}
	}
}

export function setFavoritesContext(initial: Iterable<string>): FavoritesStore {
	const store = new FavoritesStore(initial);
	setContext(KEY, store);
	return store;
}

export function getFavoritesContext(): FavoritesStore {
	const store = getContext<FavoritesStore | undefined>(KEY);
	if (!store) throw new Error('favorites context not set — missing (main)/+layout.svelte?');
	return store;
}
