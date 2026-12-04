<script lang="ts">
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Select from '$lib/components/ui/select';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as Card from '$lib/components/ui/card';
	import ImageUpload from '$lib/components/shared/image-upload.svelte';
	import DocumentImport from '$lib/components/recipes/document-import.svelte';
	import type { Category, Tag, Recipe, ExtractedRecipe } from '$lib/types';

	interface Author {
		id: string;
		display_name: string | null;
		email: string;
	}

	interface Props {
		categories: Category[];
		tags: Tag[];
		authors?: Author[];
		recipe?: Recipe & { tags: Tag[] };
	}

	let { categories, tags: initialTags, authors, recipe }: Props = $props();

	let loading = $state(false);
	let error = $state<string | null>(null);
	let tags = $state<Tag[]>(initialTags);
	let newTagName = $state('');
	let addingTag = $state(false);

	let title = $state(recipe?.title ?? '');
	let description = $state(recipe?.description ?? '');
	let ingredients = $state(recipe?.ingredients ?? '');
	let instructions = $state(recipe?.instructions ?? '');
	let prepTime = $state(recipe?.prep_time?.toString() ?? '');
	let cookTime = $state(recipe?.cook_time?.toString() ?? '');
	let servings = $state(recipe?.servings?.toString() ?? '4');
	let imageUrl = $state<string | null>(recipe?.image_url ?? null);
	let categoryId = $state(recipe?.category_id ?? '');
	let createdBy = $state(recipe?.created_by ?? '');
	let tagIds = $state<string[]>(recipe?.tags.map((t) => t.id) ?? []);

	function toggleTag(tagId: string) {
		tagIds = tagIds.includes(tagId) ? tagIds.filter((id) => id !== tagId) : [...tagIds, tagId];
	}

	function handleDocumentImport(data: ExtractedRecipe) {
		title = data.title || title;
		description = data.description || description;
		ingredients = data.ingredients || ingredients;
		instructions = data.instructions || instructions;
		prepTime = data.prep_time?.toString() || prepTime;
		cookTime = data.cook_time?.toString() || cookTime;
		servings = data.servings?.toString() || servings;
		toast.success('Document importé', {
			description: 'Les champs ont été préremplis avec les données extraites.'
		});
	}

	async function handleAddTag() {
		const trimmedName = newTagName.trim();
		if (!trimmedName) return;

		if (tags.some((t) => t.name.toLowerCase() === trimmedName.toLowerCase())) {
			toast.error('Ce tag existe déjà');
			return;
		}

		addingTag = true;
		try {
			const res = await fetch('/api/tags', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: trimmedName })
			});
			if (!res.ok) {
				const data = await res.json<{ error?: string }>();
				throw new Error(data.error ?? 'Erreur lors de la création du tag');
			}
			const { data: newTag } = await res.json<{ data: Tag }>();
			tags = [...tags, newTag].sort((a, b) => a.name.localeCompare(b.name));
			tagIds = [...tagIds, newTag.id];
			newTagName = '';
			toast.success('Tag créé', { description: `"${trimmedName}" a été ajouté` });
		} catch (err) {
			toast.error('Erreur', { description: err instanceof Error ? err.message : 'Erreur' });
		} finally {
			addingTag = false;
		}
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		loading = true;

		const payload: Record<string, unknown> = {
			title,
			description: description || null,
			ingredients: ingredients || null,
			instructions: instructions || null,
			prep_time: prepTime ? parseInt(prepTime) : null,
			cook_time: cookTime ? parseInt(cookTime) : null,
			servings: parseInt(servings) || 4,
			image_url: imageUrl || null,
			category_id: categoryId,
			tag_ids: tagIds
		};
		if (recipe && createdBy) payload.created_by = createdBy;

		try {
			const url = recipe ? `/api/recipes/${recipe.id}` : '/api/recipes';
			const method = recipe ? 'PUT' : 'POST';
			const res = await fetch(url, {
				method,
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			if (!res.ok) {
				const data = await res.json<{ error?: string }>();
				throw new Error(data.error ?? 'Une erreur est survenue');
			}
			const { data } = await res.json<{ data: { id: string } }>();

			toast.success(recipe ? 'Recette mise à jour' : 'Recette créée', {
				description: `"${title}" a été ${recipe ? 'mise à jour' : 'créée'} avec succès.`
			});
			await goto(`/recipes/${data.id}`);
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Une erreur est survenue';
			error = message;
			toast.error('Erreur', { description: message });
		} finally {
			loading = false;
		}
	}
</script>

<form onsubmit={handleSubmit} class="space-y-6">
	{#if !recipe}
		<DocumentImport onImport={handleDocumentImport} disabled={loading} />
	{/if}

	<Card.Root>
		<Card.Header>
			<Card.Title>Informations générales</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			<div class="space-y-2">
				<Label for="title">Titre *</Label>
				<Input id="title" bind:value={title} required />
			</div>

			<div class="space-y-2">
				<Label for="category">Catégorie *</Label>
				<Select.Root type="single" bind:value={categoryId}>
					<Select.Trigger id="category">
						{categories.find((c) => c.id === categoryId)?.name ?? 'Sélectionner une catégorie'}
					</Select.Trigger>
					<Select.Content>
						{#each categories as cat (cat.id)}
							<Select.Item value={cat.id} label={cat.name}>{cat.name}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			</div>

			{#if authors && authors.length > 0}
				<div class="space-y-2">
					<Label for="author">Auteur</Label>
					<Select.Root type="single" bind:value={createdBy}>
						<Select.Trigger id="author">
							{authors.find((a) => a.id === createdBy)?.display_name ||
								authors.find((a) => a.id === createdBy)?.email ||
								'Sélectionner un auteur'}
						</Select.Trigger>
						<Select.Content>
							{#each authors as author (author.id)}
								<Select.Item value={author.id} label={author.display_name || author.email}>
									{author.display_name || author.email}
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				</div>
			{/if}

			<div class="space-y-2">
				<Label for="description">Description</Label>
				<Textarea id="description" bind:value={description} rows={3} />
			</div>

			<div class="space-y-2">
				<Label>Image de la recette</Label>
				<ImageUpload
					value={imageUrl}
					onChange={(url: string | null) => {
						imageUrl = url;
					}}
					disabled={loading}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Temps et portions</Card.Title>
		</Card.Header>
		<Card.Content class="grid gap-4 sm:grid-cols-3">
			<div class="space-y-2">
				<Label for="prep_time">Temps de préparation (min)</Label>
				<Input id="prep_time" type="number" min="0" bind:value={prepTime} />
			</div>
			<div class="space-y-2">
				<Label for="cook_time">Temps de cuisson (min)</Label>
				<Input id="cook_time" type="number" min="0" bind:value={cookTime} />
			</div>
			<div class="space-y-2">
				<Label for="servings">Portions</Label>
				<Input id="servings" type="number" min="1" bind:value={servings} />
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Ingrédients et instructions</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			<div class="space-y-2">
				<Label for="ingredients">Ingrédients</Label>
				<Textarea
					id="ingredients"
					bind:value={ingredients}
					rows={6}
					placeholder="Un ingrédient par ligne..."
				/>
			</div>
			<div class="space-y-2">
				<Label for="instructions">Instructions</Label>
				<Textarea
					id="instructions"
					bind:value={instructions}
					rows={8}
					placeholder="Les étapes de préparation..."
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Tags</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			<div class="flex flex-wrap gap-3">
				{#each tags as tag (tag.id)}
					<div
						class="-m-2 flex touch-manipulation items-center space-x-2 rounded-lg p-2 active:bg-muted/50"
					>
						<Checkbox
							id="tag-{tag.id}"
							checked={tagIds.includes(tag.id)}
							onCheckedChange={() => toggleTag(tag.id)}
							class="h-5 w-5"
						/>
						<Label for="tag-{tag.id}" class="cursor-pointer text-base">{tag.name}</Label>
					</div>
				{/each}
			</div>
			<div class="flex items-end gap-2 border-t pt-4">
				<div class="flex-1 space-y-2">
					<Label for="newTag">Ajouter un nouveau tag</Label>
					<Input
						id="newTag"
						bind:value={newTagName}
						placeholder="Nom du tag..."
						onkeydown={(e: KeyboardEvent) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								void handleAddTag();
							}
						}}
					/>
				</div>
				<Button
					type="button"
					variant="outline"
					onclick={handleAddTag}
					disabled={addingTag || !newTagName.trim()}
				>
					<Plus class="mr-2 h-4 w-4" />
					{addingTag ? 'Ajout...' : 'Ajouter'}
				</Button>
			</div>
		</Card.Content>
	</Card.Root>

	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{/if}

	<div class="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
		<Button
			type="button"
			variant="outline"
			onclick={() => history.back()}
			class="h-12 w-full sm:h-10 sm:w-auto"
		>
			Annuler
		</Button>
		<Button type="submit" disabled={loading} class="h-12 w-full sm:h-10 sm:w-auto">
			{loading ? 'Enregistrement...' : recipe ? 'Mettre à jour' : 'Créer la recette'}
		</Button>
	</div>
</form>
