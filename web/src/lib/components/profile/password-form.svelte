<script lang="ts">
	import { enhance } from '$app/forms';
	import Lock from '@lucide/svelte/icons/lock';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';

	interface Props {
		form: { passwordError?: string; passwordSuccess?: boolean } | null | undefined;
	}

	let { form }: Props = $props();
	let currentPassword = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let loading = $state(false);
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Changer le mot de passe</Card.Title>
		<Card.Description>Définissez un nouveau mot de passe pour votre compte</Card.Description>
	</Card.Header>
	<Card.Content>
		<form
			method="POST"
			action="?/changePassword"
			class="space-y-4"
			use:enhance={() => {
				loading = true;
				return async ({ result, update }) => {
					loading = false;
					if (result.type === 'success') {
						currentPassword = '';
						password = '';
						confirmPassword = '';
					}
					await update({ reset: false });
				};
			}}
		>
			<div class="space-y-2">
				<Label for="currentPassword">Mot de passe actuel</Label>
				<Input
					id="currentPassword"
					name="currentPassword"
					type="password"
					bind:value={currentPassword}
					placeholder="••••••••"
				/>
			</div>

			<div class="space-y-2">
				<Label for="password">Nouveau mot de passe</Label>
				<Input
					id="password"
					name="password"
					type="password"
					bind:value={password}
					placeholder="••••••••"
					minlength={6}
				/>
			</div>

			<div class="space-y-2">
				<Label for="confirmPassword">Confirmer le mot de passe</Label>
				<Input
					id="confirmPassword"
					name="confirmPassword"
					type="password"
					bind:value={confirmPassword}
					placeholder="••••••••"
					minlength={6}
				/>
			</div>

			{#if form?.passwordError}
				<p class="text-sm text-destructive">{form.passwordError}</p>
			{:else if form?.passwordSuccess}
				<p class="text-sm text-green-600">Mot de passe mis à jour avec succès</p>
			{/if}

			<Button
				type="submit"
				disabled={loading || !currentPassword || !password || !confirmPassword}
				class="h-12 w-full sm:h-10 sm:w-auto"
			>
				<Lock class="mr-2 h-4 w-4" />
				{loading ? 'Mise à jour...' : 'Changer le mot de passe'}
			</Button>
		</form>
	</Card.Content>
</Card.Root>
