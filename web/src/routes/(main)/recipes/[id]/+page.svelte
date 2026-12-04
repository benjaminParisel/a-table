<script lang="ts">
	import { enhance } from '$app/forms';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Printer from '@lucide/svelte/icons/printer';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Clock from '@lucide/svelte/icons/clock';
	import Users from '@lucide/svelte/icons/users';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { formatTime, getTotalTime } from '$lib/utils';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const recipe = $derived(data.recipe);
	const totalTime = $derived(getTotalTime(recipe.prep_time, recipe.cook_time));
	const showImage = $derived((data.user?.show_images ?? false) && recipe.image_url);
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between print:hidden">
		<Button href="/recipes" variant="ghost">
			<ArrowLeft class="mr-2 h-4 w-4" />
			Retour
		</Button>
		<div class="flex gap-2">
			<Button variant="outline" size="icon" onclick={() => window.print()}>
				<Printer class="h-4 w-4" />
			</Button>
			<Button href="/recipes/{recipe.id}/edit" variant="outline">
				<Pencil class="mr-2 h-4 w-4" />
				Modifier
			</Button>
			<AlertDialog.Root>
				<AlertDialog.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="destructive">
							<Trash2 class="mr-2 h-4 w-4" />
							Supprimer
						</Button>
					{/snippet}
				</AlertDialog.Trigger>
				<AlertDialog.Content>
					<AlertDialog.Header>
						<AlertDialog.Title>Supprimer cette recette ?</AlertDialog.Title>
						<AlertDialog.Description>Cette action est irréversible.</AlertDialog.Description>
					</AlertDialog.Header>
					<AlertDialog.Footer>
						<AlertDialog.Cancel>Annuler</AlertDialog.Cancel>
						<form method="POST" action="?/delete" use:enhance>
							<AlertDialog.Action type="submit">Supprimer</AlertDialog.Action>
						</form>
					</AlertDialog.Footer>
				</AlertDialog.Content>
			</AlertDialog.Root>
		</div>
	</div>

	{#if showImage}
		<img
			src={recipe.image_url}
			alt={recipe.title}
			class="aspect-video w-full rounded-lg object-cover"
		/>
	{:else if data.user?.show_images}
		<div
			class="flex aspect-video w-full items-center justify-center rounded-lg bg-muted text-muted-foreground"
		>
			<span class="text-6xl">🍽️</span>
		</div>
	{/if}

	<div>
		<h1 class="text-3xl font-bold">{recipe.title}</h1>
		<p class="text-muted-foreground">{recipe.category.name}</p>
	</div>

	<div class="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
		{#if totalTime != null}
			<div class="flex items-center gap-1">
				<Clock class="h-4 w-4" />
				<span>Total : {formatTime(totalTime)}</span>
			</div>
		{/if}
		{#if recipe.prep_time != null}
			<span>Préparation : {formatTime(recipe.prep_time)}</span>
		{/if}
		{#if recipe.cook_time != null}
			<span>Cuisson : {formatTime(recipe.cook_time)}</span>
		{/if}
		<div class="flex items-center gap-1">
			<Users class="h-4 w-4" />
			<span>{recipe.servings} portions</span>
		</div>
	</div>

	{#if recipe.tags.length > 0}
		<div class="flex flex-wrap gap-1">
			{#each recipe.tags as tag (tag.id)}
				<Badge variant="secondary">{tag.name}</Badge>
			{/each}
		</div>
	{/if}

	{#if recipe.description}
		<p class="text-muted-foreground">{recipe.description}</p>
	{/if}

	<div class="grid gap-6 md:grid-cols-2">
		{#if recipe.ingredients}
			<div>
				<h2 class="mb-2 text-xl font-semibold">Ingrédients</h2>
				<ul class="list-disc space-y-1 pl-5">
					{#each recipe.ingredients.split('\n').filter(Boolean) as line, i (i)}
						<li>{line}</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if recipe.instructions}
			<div>
				<h2 class="mb-2 text-xl font-semibold">Instructions</h2>
				<div class="space-y-2">
					{#each recipe.instructions.split('\n').filter(Boolean) as paragraph, i (i)}
						<p>{paragraph}</p>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	{#if recipe.author}
		<p class="text-sm text-muted-foreground">
			Ajoutée par {recipe.author.display_name || recipe.author.email}
		</p>
	{/if}
</div>
