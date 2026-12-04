<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
	import RecipeCard from '$lib/components/recipes/recipe-card.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold">Recettes</h1>
			<p class="text-sm text-muted-foreground">{data.recipes.length} recettes</p>
		</div>
		<Button href="/recipes/new">
			<Plus class="mr-2 h-4 w-4" />
			Nouvelle recette
		</Button>
	</div>

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
		{#each data.recipes as recipe (recipe.id)}
			<RecipeCard
				{recipe}
				favorited={data.favoriteIds.has(recipe.id)}
				showImages={data.user?.show_images ?? false}
			/>
		{/each}
	</div>
</div>
