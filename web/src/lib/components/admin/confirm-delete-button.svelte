<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { Button } from '$lib/components/ui/button';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';

	interface Props {
		title: string;
		description: string;
		disabled?: boolean;
		disabledTitle?: string;
		onConfirm: () => Promise<void>;
	}

	let { title, description, disabled = false, disabledTitle, onConfirm }: Props = $props();
	let loading = $state(false);
	let open = $state(false);

	async function handleConfirm() {
		loading = true;
		try {
			await onConfirm();
		} finally {
			loading = false;
			open = false;
		}
	}
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="ghost"
				size="icon"
				disabled={loading || disabled}
				class="h-8 w-8 text-muted-foreground hover:text-destructive disabled:opacity-50"
				title={disabled ? disabledTitle : undefined}
			>
				<Trash2 class="h-4 w-4" />
			</Button>
		{/snippet}
	</AlertDialog.Trigger>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{title}</AlertDialog.Title>
			<AlertDialog.Description>{description}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
			<AlertDialog.Cancel disabled={loading} class="h-12 sm:h-10">Annuler</AlertDialog.Cancel>
			<AlertDialog.Action
				onclick={handleConfirm}
				disabled={loading}
				class="text-destructive-foreground h-12 bg-destructive hover:bg-destructive/90 sm:h-10"
			>
				{loading ? 'Suppression...' : 'Supprimer'}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
