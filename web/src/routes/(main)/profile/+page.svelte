<script lang="ts">
	import User from '@lucide/svelte/icons/user';
	import ProfileForm from '$lib/components/profile/profile-form.svelte';
	import PasswordForm from '$lib/components/profile/password-form.svelte';
	import TagsManager from '$lib/components/profile/tags-manager.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<div class="mx-auto max-w-2xl space-y-6">
	<div class="flex items-center gap-2">
		<User class="h-8 w-8" />
		<h1 class="text-3xl font-bold">Mon profil</h1>
	</div>

	<div class="space-y-6">
		<ProfileForm profile={data.user!} {form} />
		<TagsManager tags={data.tags} />
		<PasswordForm {form} />
	</div>
</div>
