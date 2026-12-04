<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import Send from '@lucide/svelte/icons/send';
	import Copy from '@lucide/svelte/icons/copy';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import * as Card from '$lib/components/ui/card';
	import ConfirmDeleteButton from '$lib/components/admin/confirm-delete-button.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let email = $state('');
	let role = $state<'user' | 'admin'>('user');
	let inviting = $state(false);
	let inviteUrl = $state<string | null>(null);

	async function updateRole(userId: string, newRole: string) {
		const formData = new FormData();
		formData.set('id', userId);
		formData.set('role', newRole);
		const res = await fetch('?/updateRole', { method: 'POST', body: formData });
		if (res.ok) {
			toast.success('Rôle modifié', {
				description: `Le rôle a été changé en "${newRole === 'admin' ? 'Admin' : 'Utilisateur'}".`
			});
		} else {
			toast.error('Erreur', { description: 'Erreur lors de la modification' });
		}
		await invalidateAll();
	}

	async function deleteUser(userId: string, displayName: string) {
		const formData = new FormData();
		formData.set('id', userId);
		const res = await fetch('?/delete', { method: 'POST', body: formData });
		if (res.ok) {
			toast.success('Utilisateur supprimé', { description: `"${displayName}" a été supprimé.` });
		} else {
			toast.error('Erreur', { description: 'Erreur lors de la suppression' });
		}
		await invalidateAll();
	}
</script>

<div class="space-y-6">
	<h1 class="text-3xl font-bold">Utilisateurs</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>Inviter un utilisateur</Card.Title>
			<Card.Description>
				Créez un lien d'invitation à usage unique et transmettez-le vous-même à la personne.
			</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-4">
			<form
				method="POST"
				action="?/invite"
				use:enhance={() => {
					inviting = true;
					return async ({ result, update }) => {
						inviting = false;
						if (result.type === 'success' && result.data?.inviteUrl) {
							inviteUrl = result.data.inviteUrl as string;
							email = '';
							role = 'user';
							toast.success('Invitation créée', {
								description: 'Transmettez le lien ci-dessous à la personne invitée.'
							});
						} else if (result.type === 'failure') {
							toast.error('Erreur', {
								description: (form?.inviteError as string) ?? 'Erreur lors de la création'
							});
						}
						await update();
					};
				}}
			>
				<div class="flex flex-col gap-4 sm:flex-row">
					<div class="flex-1 space-y-2">
						<Label for="invite-email">Email</Label>
						<Input
							id="invite-email"
							name="email"
							type="email"
							bind:value={email}
							placeholder="utilisateur@exemple.com"
							required
						/>
					</div>
					<div class="space-y-2 sm:w-[150px]">
						<Label for="invite-role">Rôle</Label>
						<Select.Root type="single" bind:value={role}>
							<Select.Trigger id="invite-role">
								{role === 'admin' ? 'Admin' : 'Utilisateur'}
							</Select.Trigger>
							<Select.Content>
								<Select.Item value="user" label="Utilisateur">Utilisateur</Select.Item>
								<Select.Item value="admin" label="Admin">Admin</Select.Item>
							</Select.Content>
						</Select.Root>
						<input type="hidden" name="role" value={role} />
					</div>
				</div>
				<Button type="submit" disabled={inviting || !email.trim()} class="mt-4">
					<Send class="mr-2 h-4 w-4" />
					{inviting ? 'Création...' : "Créer l'invitation"}
				</Button>
			</form>
			{#if inviteUrl}
				<div class="flex gap-2">
					<Input readonly value={inviteUrl} class="font-mono text-sm" />
					<Button
						type="button"
						variant="outline"
						onclick={() => {
							void navigator.clipboard.writeText(inviteUrl!);
							toast.success('Lien copié');
						}}
					>
						<Copy class="h-4 w-4" />
					</Button>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Liste des utilisateurs</Card.Title>
		</Card.Header>
		<Card.Content>
			<div class="divide-y">
				{#each data.users as user (user.id)}
					{@const isCurrentUser = user.id === data.user?.id}
					<div class="flex items-center justify-between gap-4 py-4">
						<div class="min-w-0 flex-1">
							<p class="truncate font-medium">
								{user.display_name || user.email}
								{#if isCurrentUser}
									<span class="ml-2 text-xs text-muted-foreground">(vous)</span>
								{/if}
							</p>
							<p class="truncate text-sm text-muted-foreground">{user.email}</p>
						</div>
						<div class="flex items-center gap-2">
							<Select.Root
								type="single"
								value={user.role}
								onValueChange={(v: string) => v && updateRole(user.id, v)}
								disabled={isCurrentUser}
							>
								<Select.Trigger
									class="w-[130px]"
									title={isCurrentUser
										? 'Vous ne pouvez pas modifier votre propre rôle'
										: undefined}
								>
									{user.role === 'admin' ? 'Admin' : 'Utilisateur'}
								</Select.Trigger>
								<Select.Content>
									<Select.Item value="user" label="Utilisateur">Utilisateur</Select.Item>
									<Select.Item value="admin" label="Admin">Admin</Select.Item>
								</Select.Content>
							</Select.Root>
							<ConfirmDeleteButton
								title="Supprimer l'utilisateur ?"
								description={`Êtes-vous sûr de vouloir supprimer l'utilisateur "${user.display_name || user.email}" ? Cette action supprimera définitivement son compte et toutes ses données associées. Cette action est irréversible.`}
								disabled={isCurrentUser}
								disabledTitle="Vous ne pouvez pas supprimer votre propre compte"
								onConfirm={() => deleteUser(user.id, user.display_name || user.email)}
							/>
						</div>
					</div>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>
</div>
