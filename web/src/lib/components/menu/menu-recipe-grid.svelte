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

<div class="grid grid-cols-1 gap-x-4 gap-y-8 pb-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
	{#each recipes as recipe (recipe.id)}
		<div class="min-w-0 space-y-2">
			<h3 class="text-center text-sm font-medium text-muted-foreground uppercase">
				{recipe.category.name}
			</h3>
			<RecipeCard {recipe} favorited={favoriteIds.has(recipe.id)} {showImages} />
		</div>
	{/each}
</div>
