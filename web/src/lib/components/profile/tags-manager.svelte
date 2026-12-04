<script lang="ts">
	import { toast } from 'svelte-sonner';
	import Plus from '@lucide/svelte/icons/plus';
	import TagIcon from '@lucide/svelte/icons/tag';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import type { Tag } from '$lib/types';

	interface Props {
		tags: Tag[];
	}

	let { tags: initialTags }: Props = $props();
	let tags = $state(initialTags);
	let newTagName = $state('');
	let isAdding = $state(false);

	async function handleAddTag() {
		const trimmedName = newTagName.trim();
		if (!trimmedName) return;

		if (tags.some((t) => t.name.toLowerCase() === trimmedName.toLowerCase())) {
			toast.error('Ce tag existe déjà');
			return;
		}

		isAdding = true;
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
			newTagName = '';
			toast.success('Tag créé', { description: `"${trimmedName}" a été ajouté` });
		} catch (err) {
			toast.error('Erreur', { description: err instanceof Error ? err.message : 'Erreur' });
		} finally {
			isAdding = false;
		}
	}
</script>

<Card.Root>
	<Card.Header>
		<Card.Title class="flex items-center gap-2">
			<TagIcon class="h-5 w-5" />
			Gestion des tags
		</Card.Title>
		<Card.Description>Créez de nouveaux tags pour organiser vos recettes</Card.Description>
	</Card.Header>
	<Card.Content class="space-y-4">
		<div class="flex items-end gap-2">
			<div class="flex-1 space-y-2">
				<Label for="newTagProfile">Nouveau tag</Label>
				<Input
					id="newTagProfile"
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
			<Button onclick={handleAddTag} disabled={isAdding || !newTagName.trim()}>
				<Plus class="mr-2 h-4 w-4" />
				{isAdding ? 'Ajout...' : 'Ajouter'}
			</Button>
		</div>

		<div class="border-t pt-4">
			<Label class="mb-2 block text-sm text-muted-foreground">Tags existants ({tags.length})</Label>
			{#if tags.length === 0}
				<p class="text-sm text-muted-foreground">Aucun tag disponible</p>
			{:else}
				<div class="flex flex-wrap gap-2">
					{#each tags as tag (tag.id)}
						<Badge variant="secondary">{tag.name}</Badge>
					{/each}
				</div>
			{/if}
		</div>
	</Card.Content>
</Card.Root>
