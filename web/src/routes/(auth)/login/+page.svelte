<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { APP_NAME } from '$lib/constants';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let loading = $state(false);
</script>

<Card.Root>
	<Card.Header class="text-center">
		<Card.Title class="text-2xl font-bold text-primary">{APP_NAME}</Card.Title>
		<Card.Description>Connectez-vous pour accéder aux recettes</Card.Description>
	</Card.Header>
	<Card.Content>
		<form
			method="POST"
			class="space-y-4"
			use:enhance={() => {
				loading = true;
				return async ({ result, update }) => {
					loading = false;
					if (result.type === 'failure') {
						toast.error('Connexion échouée', {
							description: result.data?.error as string | undefined
						});
					} else if (result.type === 'redirect') {
						toast.success('Bienvenue !', { description: 'Connexion réussie.' });
					}
					await update();
				};
			}}
		>
			<div class="space-y-2">
				<Label for="email">Email</Label>
				<Input
					id="email"
					name="email"
					type="email"
					placeholder="votre@email.com"
					value={form?.email ?? ''}
					required
				/>
			</div>
			<div class="space-y-2">
				<Label for="password">Mot de passe</Label>
				<Input id="password" name="password" type="password" required />
			</div>
			{#if form?.error}
				<p class="text-sm text-destructive">{form.error}</p>
			{/if}
			<Button type="submit" class="w-full" disabled={loading}>
				{loading ? 'Connexion...' : 'Se connecter'}
			</Button>
		</form>
	</Card.Content>
</Card.Root>
