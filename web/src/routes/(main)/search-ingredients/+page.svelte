<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { Button } from '$lib/components/ui/button';
	import ChipInput from '$lib/components/ui/chip-input.svelte';
	import RecipeGrid from '$lib/components/recipes/recipe-grid.svelte';
	import type { IngredientSearchResult } from '$lib/types';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let ingredients = $state<string[]>([]);
	let results = $state<IngredientSearchResult[]>([]);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let hasSearched = $state(false);

	async function handleSearch() {
		if (ingredients.length === 0) {
			error = 'Ajoutez au moins un ingrédient';
			return;
		}

		loading = true;
		error = null;

		try {
			const res = await fetch('/api/recipes/search-by-ingredients', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ingredients })
			});
			if (!res.ok) throw new Error('Erreur lors de la recherche');
			const data = await res.json<{ data: IngredientSearchResult[] }>();
			results = data.data ?? [];
			hasSearched = true;
		} catch {
			error = 'Erreur lors de la recherche';
		} finally {
			loading = false;
		}
	}
</script>

<div class="mx-auto max-w-4xl space-y-8 py-8">
	<div class="space-y-2 text-center">
		<h1 class="text-3xl font-bold">Qu'est-ce que je peux cuisiner ?</h1>
		<p class="text-lg text-muted-foreground">
			Entrez les ingrédients que vous avez et découvrez les recettes possibles
		</p>
	</div>

	<div class="space-y-4">
		<p class="text-muted-foreground">
			Entrez les ingrédients que vous avez sous la main. La recherche affichera les recettes qui
			contiennent <strong>tous</strong> ces ingrédients.
		</p>
		<ChipInput
			value={ingredients}
			onChange={(v: string[]) => {
				ingredients = v;
			}}
			placeholder="Ajouter un ingrédient (Entrée pour valider)..."
			disabled={loading}
		/>
	</div>

	<div class="flex justify-center">
		<Button onclick={handleSearch} disabled={loading || ingredients.length === 0} size="lg">
			{#if loading}
				<RefreshCw class="mr-2 h-4 w-4 animate-spin" />
				Recherche...
			{:else}
				<Search class="mr-2 h-4 w-4" />
				Rechercher
			{/if}
		</Button>
	</div>

	{#if error}
		<p class="text-center text-destructive">{error}</p>
	{/if}

	{#if hasSearched && results.length === 0}
		<p class="text-center text-muted-foreground">
			Aucune recette ne contient tous ces ingrédients.
		</p>
	{/if}

	{#if results.length > 0}
		<div class="space-y-4">
			<h2 class="text-center text-xl font-semibold">
				{results.length} recette{results.length > 1 ? 's' : ''} trouvée{results.length > 1
					? 's'
					: ''}
			</h2>
			<RecipeGrid
				recipes={results.map((r) => r.recipe)}
				favoriteIds={data.favoriteIds}
				showImages={data.user?.show_images ?? false}
			/>
		</div>
	{/if}
</div>
