<script lang="ts">
	import { enhance } from '$app/forms';
	import Save from '@lucide/svelte/icons/save';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import type { Profile } from '$lib/types';

	interface Props {
		profile: Profile;
		form: { profileError?: string; profileSuccess?: boolean } | null | undefined;
	}

	let { profile, form }: Props = $props();
	let displayName = $state(profile.display_name ?? '');
	let showImages = $state(profile.show_images);
	let loading = $state(false);
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Informations personnelles</Card.Title>
		<Card.Description>Modifiez votre nom d'affichage et vos préférences</Card.Description>
	</Card.Header>
	<Card.Content>
		<form
			method="POST"
			action="?/updateProfile"
			class="space-y-4"
			use:enhance={() => {
				loading = true;
				return async ({ update }) => {
					loading = false;
					await update();
				};
			}}
		>
			<div class="space-y-2">
				<Label for="email">Email</Label>
				<Input id="email" type="email" value={profile.email} disabled class="bg-muted" />
				<p class="text-xs text-muted-foreground">L'email ne peut pas être modifié</p>
			</div>

			<div class="space-y-2">
				<Label for="displayName">Nom d'affichage</Label>
				<Input
					id="displayName"
					name="display_name"
					bind:value={displayName}
					placeholder="Votre nom"
				/>
			</div>

			<div class="-mx-3 flex items-center space-x-3 rounded-lg p-3 active:bg-muted/50">
				<Checkbox
					id="showImages"
					name="show_images"
					checked={showImages}
					onCheckedChange={(checked) => (showImages = checked === true)}
					class="h-5 w-5"
				/>
				<Label for="showImages" class="flex-1 cursor-pointer text-base select-none">
					Afficher les images des recettes
				</Label>
			</div>

			{#if form?.profileError}
				<p class="text-sm text-destructive">{form.profileError}</p>
			{:else if form?.profileSuccess}
				<p class="text-sm text-green-600">Profil mis à jour avec succès</p>
			{/if}

			<Button type="submit" disabled={loading} class="h-12 w-full sm:h-10 sm:w-auto">
				<Save class="mr-2 h-4 w-4" />
				{loading ? 'Enregistrement...' : 'Enregistrer'}
			</Button>
		</form>
	</Card.Content>
</Card.Root>
