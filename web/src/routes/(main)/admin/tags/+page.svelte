<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import * as Card from '$lib/components/ui/card';
	import ConfirmDeleteButton from '$lib/components/admin/confirm-delete-button.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	async function deleteTag(id: string, name: string) {
		const formData = new FormData();
		formData.set('id', id);
		const res = await fetch('?/delete', { method: 'POST', body: formData });
		if (res.ok) {
			toast.success('Tag supprimé', { description: `"${name}" a été supprimé.` });
		} else {
			toast.error('Erreur', { description: 'Impossible de supprimer le tag. Veuillez réessayer.' });
		}
		await invalidateAll();
	}
</script>

<div class="space-y-6">
	<h1 class="text-3xl font-bold">Tags</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>Liste des tags</Card.Title>
		</Card.Header>
		<Card.Content>
			<div class="divide-y">
				{#each data.tags as tag (tag.id)}
					{@const usageCount = tag.usage_count || 0}
					<div class="flex items-center justify-between py-4">
						<div>
							<p class="font-medium">{tag.name}</p>
							<p class="text-sm text-muted-foreground">{tag.slug}</p>
						</div>
						<div class="flex items-center gap-4">
							<p class="text-sm text-muted-foreground">
								{usageCount} recette{usageCount !== 1 ? 's' : ''}
							</p>
							<ConfirmDeleteButton
								title="Supprimer le tag ?"
								description={`Êtes-vous sûr de vouloir supprimer le tag "${tag.name}" ?${usageCount > 0 ? ` Ce tag est utilisé par ${usageCount} recette${usageCount > 1 ? 's' : ''}. L'association sera supprimée.` : ''} Cette action est irréversible.`}
								onConfirm={() => deleteTag(tag.id, tag.name)}
							/>
						</div>
					</div>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>
</div>
