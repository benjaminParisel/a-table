<script lang="ts">
	import FileUp from '@lucide/svelte/icons/file-up';
	import Loader2 from '@lucide/svelte/icons/loader-2';
	import { cn } from '$lib/utils';
	import type { ExtractedRecipe } from '$lib/types';

	interface Props {
		onImport: (data: ExtractedRecipe) => void;
		disabled?: boolean;
	}

	let { onImport, disabled = false }: Props = $props();

	const ACCEPTED_EXTENSIONS = '.pdf,.doc,.docx';

	let isImporting = $state(false);
	let error = $state<string | null>(null);
	let inputEl: HTMLInputElement | undefined = $state();

	async function handleFileChange(e: Event) {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (!file) return;

		error = null;
		isImporting = true;

		try {
			const formData = new FormData();
			formData.append('file', file);

			const response = await fetch('/api/recipes/import', {
				method: 'POST',
				body: formData
			});

			const result = await response.json<{ data?: ExtractedRecipe; error?: string }>();

			if (!response.ok || !result.data) {
				throw new Error(result.error ?? "Erreur lors de l'import");
			}

			onImport(result.data);
		} catch (err) {
			console.error('Import error:', err);
			error = err instanceof Error ? err.message : "Erreur lors de l'import du document";
		} finally {
			isImporting = false;
			if (inputEl) inputEl.value = '';
		}
	}
</script>

<div class="space-y-2">
	<input
		bind:this={inputEl}
		type="file"
		accept={ACCEPTED_EXTENSIONS}
		onchange={handleFileChange}
		disabled={disabled || isImporting}
		class="hidden"
	/>

	<div
		onclick={() => !disabled && !isImporting && inputEl?.click()}
		role="button"
		tabindex="0"
		onkeydown={(e) => e.key === 'Enter' && !disabled && !isImporting && inputEl?.click()}
		class={cn(
			'flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/50 px-4 py-8 transition-colors hover:border-muted-foreground/50 hover:bg-muted',
			(disabled || isImporting) && 'cursor-not-allowed opacity-50',
			!(disabled || isImporting) && 'cursor-pointer'
		)}
	>
		{#if isImporting}
			<Loader2 class="h-10 w-10 animate-spin text-muted-foreground" />
			<p class="mt-2 text-sm text-muted-foreground">Analyse en cours...</p>
		{:else}
			<FileUp class="h-10 w-10 text-muted-foreground" />
			<p class="mt-2 text-sm text-muted-foreground">Importer un document pour préremplir</p>
			<p class="text-xs text-muted-foreground">PDF, DOC, DOCX (max 10 Mo)</p>
		{/if}
	</div>

	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{/if}
</div>
