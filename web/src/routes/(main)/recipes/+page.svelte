<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
	import RecipeGrid from '$lib/components/recipes/recipe-grid.svelte';
	import RecipeFilters from '$lib/components/recipes/recipe-filters.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold">Toutes les recettes</h1>
			<p class="text-sm text-muted-foreground">
				{data.recipes.length}
				{data.recipes.length <= 1 ? 'recette' : 'recettes'}
			</p>
		</div>
		<Button href="/recipes/new">
			<Plus class="mr-2 h-4 w-4" />
			Nouvelle recette
		</Button>
	</div>

	<RecipeFilters categories={data.categories} tags={data.tags} authors={data.authors} />

	<RecipeGrid recipes={data.recipes} showImages={data.user?.show_images ?? false} />
</div>
