<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import CookingPot from '@lucide/svelte/icons/cooking-pot';
	import Heart from '@lucide/svelte/icons/heart';
	import Users from '@lucide/svelte/icons/users';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { formatTime, cn } from '$lib/utils';
	import type { RecipeWithRelations } from '$lib/types';

	interface Props {
		recipe: RecipeWithRelations;
		favorited: boolean;
		showImages: boolean;
		showFavoriteButton?: boolean;
	}

	let { recipe, favorited, showImages, showFavoriteButton = true }: Props = $props();

	let isFavorited = $state(favorited);
	let pending = $state(false);

	async function toggleFavorite(e: MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
		if (pending) return;

		const next = !isFavorited;
		isFavorited = next; // optimiste
		pending = true;
		try {
			const res = await fetch('/api/favorites', {
				method: next ? 'POST' : 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ recipe_id: recipe.id })
			});
			if (!res.ok) throw new Error();
		} catch {
			isFavorited = !next; // revert
		} finally {
			pending = false;
		}
	}

	const showImage = $derived(showImages && recipe.image_url);
</script>

<a href="/recipes/{recipe.id}">
	<Card.Root
		class="h-full touch-manipulation overflow-hidden transition-all hover:shadow-lg active:scale-[0.98]"
	>
		{#if showImages}
			<div class="relative aspect-video bg-muted">
				{#if showImage}
					<img src={recipe.image_url} alt={recipe.title} class="h-full w-full object-cover" />
				{:else}
					<div class="flex h-full items-center justify-center text-muted-foreground">
						<span class="text-4xl">🍽️</span>
					</div>
				{/if}
				{#if showFavoriteButton}
					<Button
						variant="ghost"
						size="icon"
						onclick={toggleFavorite}
						class={cn(
							'absolute top-2 right-2 h-11 w-11 rounded-full bg-background/80 backdrop-blur-sm transition-transform hover:bg-background active:scale-110',
							isFavorited && 'text-red-500 hover:text-red-600'
						)}
					>
						<Heart class={cn('h-5 w-5', isFavorited && 'fill-current')} />
						<span class="sr-only">
							{isFavorited ? 'Retirer des favoris' : 'Ajouter aux favoris'}
						</span>
					</Button>
				{/if}
			</div>
		{/if}
		<Card.Header class="pb-2">
			<div class="flex items-start justify-between gap-2">
				<div class="min-w-0 flex-1">
					<h3 class="line-clamp-2 leading-tight font-semibold">{recipe.title}</h3>
					<p class="text-sm text-muted-foreground">{recipe.category.name}</p>
				</div>
				{#if showFavoriteButton && !showImages}
					<Button
						variant="ghost"
						size="icon"
						onclick={toggleFavorite}
						class={cn(
							'h-11 w-11 shrink-0 transition-transform active:scale-110',
							isFavorited && 'text-red-500 hover:text-red-600'
						)}
					>
						<Heart class={cn('h-5 w-5', isFavorited && 'fill-current')} />
					</Button>
				{/if}
			</div>
		</Card.Header>
		<Card.Content class="pt-0">
			<div class="flex items-center gap-4 text-sm text-muted-foreground">
				{#if recipe.prep_time != null}
					<div class="flex items-center gap-1" title="Temps de préparation">
						<Clock class="h-4 w-4" />
						<span>{formatTime(recipe.prep_time)}</span>
					</div>
				{/if}
				{#if recipe.cook_time != null}
					<div class="flex items-center gap-1" title="Temps de cuisson">
						<CookingPot class="h-4 w-4" />
						<span>{formatTime(recipe.cook_time)}</span>
					</div>
				{/if}
				{#if recipe.servings}
					<div class="flex items-center gap-1">
						<Users class="h-4 w-4" />
						<span>{recipe.servings}</span>
					</div>
				{/if}
			</div>
			{#if recipe.tags.length > 0}
				<div class="mt-2 flex flex-wrap gap-1">
					{#each recipe.tags.slice(0, 3) as tag (tag.id)}
						<Badge variant="secondary" class="text-xs">{tag.name}</Badge>
					{/each}
				</div>
			{/if}
		</Card.Content>
	</Card.Root>
</a>
