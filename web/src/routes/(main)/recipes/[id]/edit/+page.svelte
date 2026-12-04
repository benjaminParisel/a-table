<script lang="ts">
	import RecipeForm from '$lib/components/recipes/recipe-form.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="mx-auto max-w-3xl space-y-6">
	<h1 class="text-3xl font-bold">Modifier la recette</h1>
	<RecipeForm
		categories={data.categories}
		tags={data.tags}
		authors={data.authors}
		recipe={data.recipe}
	/>
</div>
