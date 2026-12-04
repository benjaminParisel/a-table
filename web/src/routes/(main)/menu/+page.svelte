<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import Dices from '@lucide/svelte/icons/dices';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Star from '@lucide/svelte/icons/star';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Label } from '$lib/components/ui/label';
	import { Slider } from '$lib/components/ui/slider';
	import * as Card from '$lib/components/ui/card';
	import MenuRecipeGrid from '$lib/components/menu/menu-recipe-grid.svelte';
	import type { RecipeWithRelations } from '$lib/types';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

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

<div class="mx-auto max-w-4xl space-y-6">
	<div class="space-y-2 text-center">
		<h1 class="text-3xl font-bold">Générateur de Menu</h1>
		<p class="text-muted-foreground">Laissez le hasard vous inspirer pour votre prochain repas !</p>
	</div>

	<div class="space-y-8">
		{#if data.favoriteMenu}
			<Card.Root class="border-yellow-200 dark:border-yellow-800">
				<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
					<Card.Title class="flex items-center gap-2 text-lg">
						<Star class="h-5 w-5 fill-yellow-400 text-yellow-400" />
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
						favoriteIds={data.favoriteIds}
						showImages={data.user?.show_images ?? false}
					/>
				</Card.Content>
			</Card.Root>
		{/if}

		<div class="space-y-4">
			<h2 class="text-lg font-semibold">Sélectionnez les catégories à inclure :</h2>
			<div class="flex flex-wrap gap-2">
				{#each data.categories as category (category.id)}
					<div
						role="button"
						tabindex="0"
						onclick={() => category.recipe_count > 0 && toggleCategory(category.slug)}
						onkeydown={(e) =>
							e.key === 'Enter' && category.recipe_count > 0 && toggleCategory(category.slug)}
						class="flex touch-manipulation items-center space-x-2 rounded-lg border p-3 transition-colors {category.recipe_count ===
						0
							? 'opacity-50'
							: selectedCategories.includes(category.slug)
								? 'border-primary bg-primary/10'
								: 'active:bg-muted/50'}"
					>
						<Checkbox
							id="cat-{category.slug}"
							checked={selectedCategories.includes(category.slug)}
							onCheckedChange={() => toggleCategory(category.slug)}
							disabled={category.recipe_count === 0}
							class="h-5 w-5"
						/>
						<Label
							for="cat-{category.slug}"
							class="cursor-pointer text-base {category.recipe_count === 0
								? 'text-muted-foreground line-through'
								: ''}"
						>
							{category.name}{category.recipe_count === 0 ? ' (vide)' : ''}
						</Label>
					</div>
				{/each}
			</div>
		</div>

		<div class="space-y-4">
			<h2 class="text-lg font-semibold">Nombre de menus à générer : {menuCount}</h2>
			<div class="max-w-sm">
				<Slider type="single" bind:value={menuCount} min={1} max={5} step={1} class="py-2" />
				<div class="mt-2 flex justify-between text-sm text-muted-foreground">
					<span>1</span>
					<span>2</span>
					<span>3</span>
					<span>4</span>
					<span>5</span>
				</div>
			</div>
		</div>

		<div class="flex justify-center px-4">
			<Button
				onclick={generateMenu}
				disabled={loading || selectedCategories.length === 0}
				size="lg"
				class="h-14 w-full text-base sm:h-12 sm:w-auto"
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
			<div class="space-y-8">
				{#each generatedMenus as menu, menuIndex (menuIndex)}
					<div
						class="flex flex-col gap-6 overflow-hidden rounded-lg border p-5 pb-7 sm:p-6 sm:pb-8"
					>
						<div class="flex items-center justify-center gap-3">
							<h2 class="text-xl font-semibold">
								{generatedMenus.length > 1 ? `Menu ${menuIndex + 1}` : 'Votre menu'}
							</h2>
							<Button
								variant="ghost"
								size="icon"
								onclick={() => saveFavoriteMenu(menuIndex)}
								disabled={savingMenuIndex === menuIndex}
								title={isMenuFavorited(menuIndex) ? 'Menu favori' : 'Sauvegarder en favori'}
								class="h-11 w-11 touch-manipulation transition-transform active:scale-110"
							>
								<Star
									class="h-6 w-6 {isMenuFavorited(menuIndex)
										? 'fill-yellow-400 text-yellow-400'
										: ''}"
								/>
							</Button>
						</div>
						<MenuRecipeGrid
							recipes={menu}
							favoriteIds={data.favoriteIds}
							showImages={data.user?.show_images ?? false}
						/>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
