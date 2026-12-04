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
		<Card.Description>Définissez votre mot de passe pour activer votre compte</Card.Description>
	</Card.Header>
	<Card.Content>
		<form
			method="POST"
			class="space-y-4"
			use:enhance={() => {
				loading = true;
				return async ({ result, update }) => {
					loading = false;
					if (result.type === 'redirect') {
						toast.success('Bienvenue !', { description: 'Votre compte est créé.' });
					}
					await update();
				};
			}}
		>
			<div class="space-y-2">
				<Label for="password">Mot de passe</Label>
				<Input id="password" name="password" type="password" minlength={6} required />
			</div>
			<div class="space-y-2">
				<Label for="confirmPassword">Confirmer le mot de passe</Label>
				<Input id="confirmPassword" name="confirmPassword" type="password" minlength={6} required />
			</div>
			{#if form?.error}
				<p class="text-sm text-destructive">{form.error}</p>
			{/if}
			<Button type="submit" class="w-full" disabled={loading}>
				{loading ? 'Création...' : 'Activer mon compte'}
			</Button>
		</form>
	</Card.Content>
</Card.Root>
