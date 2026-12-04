<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import Tags from '@lucide/svelte/icons/tags';
	import FolderTree from '@lucide/svelte/icons/folder-tree';
	import * as Card from '$lib/components/ui/card';

	const adminLinks = [
		{
			href: '/admin/users',
			title: 'Utilisateurs',
			description: 'Gérer les utilisateurs et les invitations',
			icon: Users
		},
		{
			href: '/admin/categories',
			title: 'Catégories',
			description: 'Gérer les catégories de recettes',
			icon: FolderTree
		},
		{ href: '/admin/tags', title: 'Tags', description: 'Gérer les tags des recettes', icon: Tags }
	];
</script>

<div class="space-y-6">
	<h1 class="text-3xl font-bold">Administration</h1>

	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each adminLinks as link (link.href)}
			<a href={link.href}>
				<Card.Root class="h-full transition-shadow hover:shadow-lg">
					<Card.Header>
						<link.icon class="mb-2 h-8 w-8 text-primary" />
						<Card.Title>{link.title}</Card.Title>
						<Card.Description>{link.description}</Card.Description>
					</Card.Header>
				</Card.Root>
			</a>
		{/each}
	</div>
</div>
