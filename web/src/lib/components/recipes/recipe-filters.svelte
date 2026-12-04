<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import CookingPot from '@lucide/svelte/icons/cooking-pot';
	import User from '@lucide/svelte/icons/user';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import * as Select from '$lib/components/ui/select';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Badge } from '$lib/components/ui/badge';
	import { PREP_TIME_FILTERS, COOK_TIME_FILTERS } from '$lib/constants';
	import type { Category, Tag } from '$lib/types';

	interface Author {
		id: string;
		display_name: string | null;
		email: string;
	}

	interface Props {
		categories: Category[];
		tags: Tag[];
		authors: Author[];
	}

	let { categories, tags, authors }: Props = $props();

	interface FilterState {
		search: string;
		categories: string[];
		tags: string[];
		prepTimeMax: string;
		cookTimeMax: string;
		authors: string[];
	}

	function filtersFromUrl(params: URLSearchParams): FilterState {
		return {
			search: params.get('search') ?? '',
			categories: params.get('categories')?.split(',').filter(Boolean) ?? [],
			tags: params.get('tags')?.split(',').filter(Boolean) ?? [],
			prepTimeMax: params.get('prepTimeMax') ?? '',
			cookTimeMax: params.get('cookTimeMax') ?? '',
			authors: params.get('authors')?.split(',').filter(Boolean) ?? []
		};
	}

	let isExpanded = $state(false);

	// Seedé depuis l'URL au montage, puis resynchronisé par le $effect
	// ci-dessous à chaque changement d'URL (navigation précédent/suivant,
	// ou nos propres `goto` debouncés) — pattern volontaire déjà utilisé
	// ailleurs dans le code (seed d'un $state depuis une prop/valeur externe).
	// eslint-disable-next-line svelte/prefer-writable-derived
	let filters = $state<FilterState>(filtersFromUrl(page.url.searchParams));

	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	const activeFiltersCount = $derived(
		[
			filters.prepTimeMax,
			filters.cookTimeMax,
			...filters.categories,
			...filters.authors,
			...filters.tags
		].filter(Boolean).length
	);

	const hasFilters = $derived(
		filters.search !== '' ||
			filters.categories.length > 0 ||
			filters.tags.length > 0 ||
			filters.prepTimeMax !== '' ||
			filters.cookTimeMax !== '' ||
			filters.authors.length > 0
	);

	// Le filtre auteur n'a d'intérêt que si plusieurs auteurs distincts
	// existent parmi les recettes (cf. inventaire fonctionnel, issue #4).
	const showAuthorsFilter = $derived(authors.length > 1);

	// Applique les filtres à l'URL avec debounce (400ms), via une vraie
	// navigation SvelteKit pour que +page.server.ts recharge les données
	// filtrées côté serveur.
	function applyFilters(newFilters: FilterState) {
		if (debounceTimer) clearTimeout(debounceTimer);

		debounceTimer = setTimeout(() => {
			const params = new SvelteURLSearchParams();

			if (newFilters.search) params.set('search', newFilters.search);
			if (newFilters.categories.length > 0)
				params.set('categories', newFilters.categories.join(','));
			if (newFilters.tags.length > 0) params.set('tags', newFilters.tags.join(','));
			if (newFilters.prepTimeMax) params.set('prepTimeMax', newFilters.prepTimeMax);
			if (newFilters.cookTimeMax) params.set('cookTimeMax', newFilters.cookTimeMax);
			if (newFilters.authors.length > 0) params.set('authors', newFilters.authors.join(','));

			const queryString = params.toString();
			void goto(queryString ? `/recipes?${queryString}` : '/recipes', {
				keepFocus: true,
				noScroll: true
			});
		}, 400);
	}

	function updateFilter<K extends keyof FilterState>(key: K, value: FilterState[K]) {
		filters = { ...filters, [key]: value };
		applyFilters(filters);
	}

	// Resynchronise l'état local quand l'URL change (back/forward du
	// navigateur, ou nos propres navigations debouncées une fois appliquées).
	$effect(() => {
		filters = filtersFromUrl(page.url.searchParams);
	});

	function toggleTag(tagSlug: string) {
		const newTags = filters.tags.includes(tagSlug)
			? filters.tags.filter((t) => t !== tagSlug)
			: [...filters.tags, tagSlug];
		updateFilter('tags', newTags);
	}

	function toggleCategory(categorySlug: string) {
		const newCategories = filters.categories.includes(categorySlug)
			? filters.categories.filter((c) => c !== categorySlug)
			: [...filters.categories, categorySlug];
		updateFilter('categories', newCategories);
	}

	function toggleAuthor(authorId: string) {
		const newAuthors = filters.authors.includes(authorId)
			? filters.authors.filter((a) => a !== authorId)
			: [...filters.authors, authorId];
		updateFilter('authors', newAuthors);
	}

	function clearFilters() {
		if (debounceTimer) clearTimeout(debounceTimer);
		filters = {
			search: '',
			categories: [],
			tags: [],
			prepTimeMax: '',
			cookTimeMax: '',
			authors: []
		};
		void goto('/recipes');
	}
</script>

<div class="space-y-4">
	<!-- Barre de recherche + bouton filtres (toujours visible) -->
	<div class="flex gap-2">
		<div class="relative flex-1">
			<Search class="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				placeholder="Rechercher une recette..."
				value={filters.search}
				oninput={(e: Event & { currentTarget: HTMLInputElement }) =>
					updateFilter('search', e.currentTarget.value)}
				class="pl-9"
			/>
		</div>
		<!-- Bouton toggle filtres - visible uniquement sur mobile -->
		<Button
			variant="outline"
			size="icon"
			class="relative shrink-0 sm:hidden"
			onclick={() => (isExpanded = !isExpanded)}
		>
			{#if isExpanded}
				<ChevronUp class="h-4 w-4" />
			{:else}
				<SlidersHorizontal class="h-4 w-4" />
			{/if}
			{#if activeFiltersCount > 0 && !isExpanded}
				<span
					class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground"
				>
					{activeFiltersCount}
				</span>
			{/if}
		</Button>
	</div>

	<!-- Filtres - masqués sur mobile sauf si expanded, toujours visibles sur desktop -->
	<div class="space-y-4 {isExpanded ? 'block' : 'hidden'} sm:block">
		<div class="flex flex-col gap-4 sm:flex-row">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" class="w-full justify-between sm:w-[180px]">
							<span class="truncate">
								{filters.categories.length === 0
									? 'Catégories'
									: filters.categories.length === 1
										? categories.find((c) => c.slug === filters.categories[0])?.name
										: `${filters.categories.length} catégories`}
							</span>
							<ChevronDown class="ml-2 h-4 w-4 shrink-0 opacity-50" />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-[180px]">
					{#each categories as cat (cat.id)}
						<DropdownMenu.CheckboxItem
							checked={filters.categories.includes(cat.slug)}
							onCheckedChange={() => toggleCategory(cat.slug)}
						>
							{cat.name}
						</DropdownMenu.CheckboxItem>
					{/each}
				</DropdownMenu.Content>
			</DropdownMenu.Root>

			<Select.Root
				type="single"
				value={filters.prepTimeMax || 'all'}
				onValueChange={(value: string) => updateFilter('prepTimeMax', value === 'all' ? '' : value)}
			>
				<Select.Trigger class="w-full sm:w-[180px]">
					<div class="flex items-center gap-2">
						<ChefHat class="h-4 w-4 shrink-0" />
						{filters.prepTimeMax
							? (PREP_TIME_FILTERS.find((f) => f.value === filters.prepTimeMax)?.label ?? '')
							: 'Toute préparation'}
					</div>
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="all" label="Toute préparation">Toute préparation</Select.Item>
					{#each PREP_TIME_FILTERS as filter (filter.value)}
						<Select.Item value={filter.value} label={filter.label}>{filter.label}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>

			<Select.Root
				type="single"
				value={filters.cookTimeMax || 'all'}
				onValueChange={(value: string) => updateFilter('cookTimeMax', value === 'all' ? '' : value)}
			>
				<Select.Trigger class="w-full sm:w-[180px]">
					<div class="flex items-center gap-2">
						<CookingPot class="h-4 w-4 shrink-0" />
						{filters.cookTimeMax
							? (COOK_TIME_FILTERS.find((f) => f.value === filters.cookTimeMax)?.label ?? '')
							: 'Toute cuisson'}
					</div>
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="all" label="Toute cuisson">Toute cuisson</Select.Item>
					{#each COOK_TIME_FILTERS as filter (filter.value)}
						<Select.Item value={filter.value} label={filter.label}>{filter.label}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>

			{#if showAuthorsFilter}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="outline" class="w-full justify-between sm:w-[180px]">
								<div class="flex items-center gap-2 truncate">
									<User class="h-4 w-4 shrink-0" />
									<span class="truncate">
										{filters.authors.length === 0
											? 'Auteurs'
											: filters.authors.length === 1
												? (authors.find((a) => a.id === filters.authors[0])?.display_name ??
													authors.find((a) => a.id === filters.authors[0])?.email)
												: `${filters.authors.length} auteurs`}
									</span>
								</div>
								<ChevronDown class="ml-2 h-4 w-4 shrink-0 opacity-50" />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content class="w-[180px]">
						{#each authors as author (author.id)}
							<DropdownMenu.CheckboxItem
								checked={filters.authors.includes(author.id)}
								onCheckedChange={() => toggleAuthor(author.id)}
							>
								{author.display_name || author.email}
							</DropdownMenu.CheckboxItem>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{/if}
		</div>

		<div class="flex flex-wrap gap-2">
			{#each tags as tag (tag.id)}
				<Badge
					variant={filters.tags.includes(tag.slug) ? 'default' : 'outline'}
					class="cursor-pointer"
					onclick={() => toggleTag(tag.slug)}
				>
					{tag.name}
				</Badge>
			{/each}
		</div>

		{#if hasFilters}
			<Button variant="ghost" size="sm" onclick={clearFilters}>
				<X class="mr-2 h-4 w-4" />
				Effacer les filtres
			</Button>
		{/if}
	</div>
</div>
