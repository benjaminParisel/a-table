<script lang="ts">
	import RecipeCard from '$lib/components/recipes/recipe-card.svelte';
	import type { RecipeWithRelations } from '$lib/types';

	interface Props {
		recipes: RecipeWithRelations[];
		favoriteIds: Set<string>;
		showImages: boolean;
	}

	let { recipes, favoriteIds, showImages }: Props = $props();
</script>

<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
	{#each recipes as recipe (recipe.id)}
		<RecipeCard {recipe} favorited={favoriteIds.has(recipe.id)} {showImages} />
	{/each}
</div>
