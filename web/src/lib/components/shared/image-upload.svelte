<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import Loader2 from '@lucide/svelte/icons/loader-2';
	import { Button } from '$lib/components/ui/button';
	import { cn } from '$lib/utils';

	interface Props {
		value: string | null;
		onChange: (url: string | null) => void;
		disabled?: boolean;
	}

	let { value, onChange, disabled = false }: Props = $props();
	let isUploading = $state(false);
	let error = $state<string | null>(null);
	let inputEl: HTMLInputElement | undefined = $state();

	async function handleFileChange(e: Event) {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (!file) return;

		if (!file.type.startsWith('image/')) {
			error = 'Le fichier doit être une image';
			return;
		}
		if (file.size > 5 * 1024 * 1024) {
			error = "L'image ne doit pas dépasser 5 Mo";
			return;
		}

		error = null;
		isUploading = true;

		try {
			const formData = new FormData();
			formData.append('file', file);
			const res = await fetch('/api/upload', { method: 'POST', body: formData });
			const data = await res.json<{ url?: string; error?: string }>();

			if (!res.ok || !data.url) throw new Error(data.error ?? "Erreur lors de l'upload de l'image");
			onChange(data.url);
		} catch {
			error = "Erreur lors de l'upload de l'image";
		} finally {
			isUploading = false;
			if (inputEl) inputEl.value = '';
		}
	}

	async function handleRemove() {
		if (!value) return;
		try {
			await fetch('/api/upload', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ url: value })
			});
		} catch {
			// best-effort
		}
		onChange(null);
	}
</script>

<div class="space-y-2">
	<input
		bind:this={inputEl}
		type="file"
		accept="image/*"
		onchange={handleFileChange}
		disabled={disabled || isUploading}
		class="hidden"
	/>

	{#if value}
		<div class="relative aspect-video w-full max-w-md overflow-hidden rounded-lg bg-muted">
			<img src={value} alt="Aperçu" class="h-full w-full object-cover" />
			<Button
				type="button"
				variant="destructive"
				size="icon"
				class="absolute top-2 right-2"
				onclick={handleRemove}
				disabled={disabled || isUploading}
			>
				<X class="h-4 w-4" />
			</Button>
		</div>
	{:else}
		<div
			onclick={() => !disabled && !isUploading && inputEl?.click()}
			role="button"
			tabindex="0"
			onkeydown={(e) => e.key === 'Enter' && inputEl?.click()}
			class={cn(
				'flex aspect-video w-full max-w-md cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/50 transition-colors hover:border-muted-foreground/50 hover:bg-muted',
				(disabled || isUploading) && 'cursor-not-allowed opacity-50'
			)}
		>
			{#if isUploading}
				<Loader2 class="h-10 w-10 animate-spin text-muted-foreground" />
				<p class="mt-2 text-sm text-muted-foreground">Upload en cours...</p>
			{:else}
				<Upload class="h-10 w-10 text-muted-foreground" />
				<p class="mt-2 text-sm text-muted-foreground">Cliquez pour ajouter une image</p>
				<p class="text-xs text-muted-foreground">PNG, JPG, WebP (max 5 Mo)</p>
			{/if}
		</div>
	{/if}

	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{/if}
</div>
