<script lang="ts">
	import Heart from '@lucide/svelte/icons/heart';
	import RecipeGrid from '$lib/components/recipes/recipe-grid.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="space-y-6">
	<div class="flex items-center gap-2">
		<Heart class="h-8 w-8 fill-red-500 text-red-500" />
		<h1 class="text-3xl font-bold">Mes favoris</h1>
	</div>

	{#if data.recipes.length === 0}
		<div class="py-12 text-center">
			<Heart class="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
			<h2 class="mb-2 text-xl font-semibold">Aucune recette favorite</h2>
			<p class="text-muted-foreground">
				Cliquez sur le cœur des recettes pour les ajouter à vos favoris.
			</p>
		</div>
	{:else}
		<p class="text-muted-foreground">
			{data.recipes.length} recette{data.recipes.length > 1 ? 's' : ''} favorite{data.recipes
				.length > 1
				? 's'
				: ''}
		</p>
		<RecipeGrid
			recipes={data.recipes}
			favoriteIds={new Set(data.recipes.map((r) => r.id))}
			showImages={data.user?.show_images ?? false}
		/>
	{/if}
</div>
