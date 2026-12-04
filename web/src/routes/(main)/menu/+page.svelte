<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import Dices from '@lucide/svelte/icons/dices';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Star from '@lucide/svelte/icons/star';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Check from '@lucide/svelte/icons/check';
	import Soup from '@lucide/svelte/icons/soup';
	import UtensilsCrossed from '@lucide/svelte/icons/utensils-crossed';
	import CakeSlice from '@lucide/svelte/icons/cake-slice';
	import Wine from '@lucide/svelte/icons/wine';
	import Salad from '@lucide/svelte/icons/salad';
	import { Button } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import { Slider } from '$lib/components/ui/slider';
	import * as Card from '$lib/components/ui/card';
	import { cn } from '$lib/utils';
	import MenuRecipeGrid from '$lib/components/menu/menu-recipe-grid.svelte';
	import type { RecipeWithRelations } from '$lib/types';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Une touche de personnalité par catégorie — recette iso-fonctionnelle,
	// juste une icône en plus ; les catégories hors de cette liste (créées
	// depuis l'admin) retombent sur ChefHat.
	const CATEGORY_ICONS: Record<string, typeof ChefHat> = {
		starter: Soup,
		main: UtensilsCrossed,
		dessert: CakeSlice,
		appetizer: Wine,
		side: Salad
	};

	let selectedCategories = $state(
		data.categories
			.filter((c) => ['starter', 'main', 'dessert'].includes(c.slug))
			.map((c) => c.slug)
	);
	let generatedMenus = $state<RecipeWithRelations[][]>([]);
	let menuCount = $state(1);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let deletingFavorite = $state(false);
	let savingMenuIndex = $state<number | null>(null);

	function toggleCategory(slug: string) {
		selectedCategories = selectedCategories.includes(slug)
			? selectedCategories.filter((s) => s !== slug)
			: [...selectedCategories, slug];
	}

	function menuRecipeIds(menuIndex: number) {
		return generatedMenus[menuIndex]?.map((r) => r.id) ?? [];
	}

	function isMenuFavorited(menuIndex: number) {
		const favoriteIds = data.favoriteMenu?.recipes.map((r) => r.id) ?? [];
		const ids = menuRecipeIds(menuIndex);
		if (favoriteIds.length === 0 || ids.length !== favoriteIds.length) return false;
		return ids.every((id) => favoriteIds.includes(id));
	}

	async function generateMenu() {
		if (selectedCategories.length === 0) {
			error = 'Sélectionnez au moins une catégorie';
			return;
		}
		loading = true;
		error = null;
		try {
			const res = await fetch('/api/menu/generate', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ categories: selectedCategories, count: menuCount })
			});
			if (!res.ok) throw new Error('Erreur lors de la génération');
			const result = await res.json<{ menus: RecipeWithRelations[][] }>();
			generatedMenus = result.menus;
		} catch {
			error = 'Erreur lors de la génération du menu';
		} finally {
			loading = false;
		}
	}

	async function saveFavoriteMenu(menuIndex: number) {
		savingMenuIndex = menuIndex;
		try {
			const res = await fetch('/api/menu/favorite', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ recipe_ids: menuRecipeIds(menuIndex) })
			});
			if (!res.ok) throw new Error();
			toast.success('Menu sauvegardé en favori !');
			await invalidateAll();
		} catch {
			toast.error('Erreur lors de la sauvegarde du menu');
		} finally {
			savingMenuIndex = null;
		}
	}

	async function deleteFavoriteMenu() {
		deletingFavorite = true;
		try {
			const res = await fetch('/api/menu/favorite', { method: 'DELETE' });
			if (!res.ok) throw new Error();
			toast.success('Menu favori supprimé');
			await invalidateAll();
		} catch {
			toast.error('Erreur lors de la suppression');
		} finally {
			deletingFavorite = false;
		}
	}
</script>

<div class="mx-auto max-w-4xl space-y-8">
	<div class="space-y-3 text-center">
		<div class="inline-flex items-center justify-center rounded-full bg-primary/10 p-3">
			<ChefHat class="h-8 w-8 text-primary" />
		</div>
		<h1 class="text-3xl font-bold">Générateur de menu</h1>
		<p class="text-muted-foreground">Laissez le hasard vous inspirer pour votre prochain repas !</p>
	</div>

	{#if data.favoriteMenu}
		<Card.Root
			class="border-amber-300/60 bg-amber-50/40 dark:border-amber-800/60 dark:bg-amber-950/20"
		>
			<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
				<Card.Title class="flex items-center gap-2 text-lg">
					<Star class="h-5 w-5 fill-amber-400 text-amber-400" />
					Mon menu favori
				</Card.Title>
				<Button
					variant="ghost"
					size="icon"
					onclick={deleteFavoriteMenu}
					disabled={deletingFavorite}
					title="Supprimer le menu favori"
				>
					<Trash2 class="h-4 w-4 text-destructive" />
				</Button>
			</Card.Header>
			<Card.Content class="overflow-hidden">
				<MenuRecipeGrid
					recipes={data.favoriteMenu.recipes}
					showImages={data.user?.show_images ?? false}
				/>
			</Card.Content>
		</Card.Root>
	{/if}

	<Card.Root>
		<Card.Content class="space-y-6 pt-6">
			<div class="space-y-3">
				<Label class="text-base">Catégories à inclure</Label>
				<div class="flex flex-wrap gap-2">
					{#each data.categories as category (category.id)}
						{@const Icon = CATEGORY_ICONS[category.slug] ?? ChefHat}
						{@const selected = selectedCategories.includes(category.slug)}
						{@const empty = category.recipe_count === 0}
						<button
							type="button"
							disabled={empty}
							onclick={() => toggleCategory(category.slug)}
							class={cn(
								'flex touch-manipulation items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors',
								empty && 'cursor-not-allowed border-dashed text-muted-foreground opacity-60',
								!empty && selected && 'border-primary bg-primary text-primary-foreground shadow-sm',
								!empty && !selected && 'border-border bg-background hover:bg-muted active:bg-muted'
							)}
						>
							<Icon class="h-4 w-4" />
							{category.name}
							{#if empty}
								<span class="text-xs">(vide)</span>
							{:else if selected}
								<Check class="h-3.5 w-3.5" />
							{/if}
						</button>
					{/each}
				</div>
			</div>

			<div class="space-y-3 border-t pt-6">
				<div class="flex items-center justify-between">
					<Label class="text-base">Nombre de menus à générer</Label>
					<span
						class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
					>
						{menuCount}
					</span>
				</div>
				<Slider type="single" bind:value={menuCount} min={1} max={5} step={1} class="py-2" />
				<div class="flex justify-between text-xs text-muted-foreground">
					<span>1</span>
					<span>2</span>
					<span>3</span>
					<span>4</span>
					<span>5</span>
				</div>
			</div>
		</Card.Content>
	</Card.Root>

	<div class="flex justify-center px-4">
		<Button
			onclick={generateMenu}
			disabled={loading || selectedCategories.length === 0}
			size="lg"
			class="h-14 w-full text-base shadow-md sm:h-12 sm:w-auto"
		>
			{#if loading}
				<RefreshCw class="mr-2 h-4 w-4 animate-spin" />
				Génération...
			{:else if generatedMenus.length > 0}
				<RefreshCw class="mr-2 h-4 w-4" />
				Régénérer
			{:else}
				<Dices class="mr-2 h-4 w-4" />
				Générer {menuCount > 1 ? `${menuCount} menus` : 'un menu'}
			{/if}
		</Button>
	</div>

	{#if error}
		<p class="text-center text-destructive">{error}</p>
	{/if}

	{#if generatedMenus.length > 0}
		<div class="space-y-6">
			{#each generatedMenus as menu, menuIndex (menuIndex)}
				<Card.Root class="overflow-hidden">
					<Card.Header
						class="flex flex-row items-center justify-center gap-3 space-y-0 bg-primary/5 pb-4"
					>
						<Card.Title class="text-xl">
							{generatedMenus.length > 1 ? `Menu ${menuIndex + 1}` : 'Votre menu'}
						</Card.Title>
						<Button
							variant="ghost"
							size="icon"
							onclick={() => saveFavoriteMenu(menuIndex)}
							disabled={savingMenuIndex === menuIndex}
							title={isMenuFavorited(menuIndex) ? 'Menu favori' : 'Sauvegarder en favori'}
							class="h-11 w-11 touch-manipulation transition-transform active:scale-110"
						>
							<Star
								class={cn('h-6 w-6', isMenuFavorited(menuIndex) && 'fill-amber-400 text-amber-400')}
							/>
						</Button>
					</Card.Header>
					<Card.Content class="pt-6">
						<MenuRecipeGrid recipes={menu} showImages={data.user?.show_images ?? false} />
					</Card.Content>
				</Card.Root>
			{/each}
		</div>
	{/if}
</div>
