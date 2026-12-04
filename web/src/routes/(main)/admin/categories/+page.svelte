<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Card from '$lib/components/ui/card';
	import ConfirmDeleteButton from '$lib/components/admin/confirm-delete-button.svelte';
	import type { ActionData, PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let name = $state('');
	let adding = $state(false);

	async function deleteCategory(id: string) {
		const formData = new FormData();
		formData.set('id', id);
		const res = await fetch('?/delete', { method: 'POST', body: formData });
		const result = await res.json<{ type: string; data?: string }>();
		if (result.type === 'failure') {
			const parsed = result.data ? (JSON.parse(result.data) as ActionData) : null;
			toast.error('Erreur', { description: parsed?.error ?? 'Erreur lors de la suppression' });
		} else {
			toast.success('Catégorie supprimée');
		}
		await invalidateAll();
	}
</script>

<div class="space-y-6">
	<h1 class="text-3xl font-bold">Catégories</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>Ajouter une catégorie</Card.Title>
		</Card.Header>
		<Card.Content>
			<form
				method="POST"
				action="?/create"
				class="flex gap-2"
				use:enhance={() => {
					adding = true;
					return async ({ result, update }) => {
						adding = false;
						if (result.type === 'success') {
							toast.success('Catégorie créée', { description: `"${name}" a été ajoutée.` });
							name = '';
						} else if (result.type === 'failure') {
							toast.error('Erreur', { description: form?.error ?? 'Erreur lors de la création' });
						}
						await update();
					};
				}}
			>
				<Input name="name" bind:value={name} placeholder="Nom de la catégorie..." class="flex-1" />
				<Button type="submit" disabled={adding || !name.trim()}>
					<Plus class="mr-2 h-4 w-4" />
					{adding ? 'Ajout...' : 'Ajouter'}
				</Button>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Liste des catégories</Card.Title>
		</Card.Header>
		<Card.Content>
			<div class="divide-y">
				{#each data.categories as category (category.id)}
					{@const recipeCount = category.recipe_count || 0}
					<div class="flex items-center justify-between py-4">
						<div>
							<p class="font-medium">{category.name}</p>
							<p class="text-sm text-muted-foreground">{category.slug}</p>
						</div>
						<div class="flex items-center gap-4">
							<p class="text-sm text-muted-foreground">
								{recipeCount} recette{recipeCount !== 1 ? 's' : ''}
							</p>
							<ConfirmDeleteButton
								title="Supprimer la catégorie ?"
								description={`Êtes-vous sûr de vouloir supprimer la catégorie "${category.name}" ? Cette action est irréversible.`}
								disabled={recipeCount > 0}
								disabledTitle="Impossible de supprimer : catégorie utilisée par des recettes"
								onConfirm={() => deleteCategory(category.id)}
							/>
						</div>
					</div>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>
</div>
