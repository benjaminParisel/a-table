<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { Badge } from '$lib/components/ui/badge';
	import { Input } from '$lib/components/ui/input';

	interface Props {
		value: string[];
		onChange: (values: string[]) => void;
		placeholder?: string;
		disabled?: boolean;
	}

	let { value, onChange, placeholder = 'Ajouter...', disabled = false }: Props = $props();
	let inputValue = $state('');

	function addChip(chip: string) {
		const trimmed = chip.trim().toLowerCase();
		if (trimmed && !value.includes(trimmed)) onChange([...value, trimmed]);
		inputValue = '';
	}

	function removeChip(chipToRemove: string) {
		onChange(value.filter((chip) => chip !== chipToRemove));
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ',') {
			e.preventDefault();
			addChip(inputValue);
		} else if (e.key === 'Backspace' && !inputValue && value.length > 0) {
			removeChip(value[value.length - 1]);
		}
	}
</script>

<div class="space-y-2">
	<Input
		bind:value={inputValue}
		onkeydown={handleKeydown}
		onblur={() => inputValue && addChip(inputValue)}
		{placeholder}
		{disabled}
	/>
	{#if value.length > 0}
		<div class="flex flex-wrap gap-2">
			{#each value as chip (chip)}
				<Badge variant="secondary" class="flex items-center gap-1 pr-1">
					{chip}
					<button
						type="button"
						onclick={() => removeChip(chip)}
						class="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"
						{disabled}
					>
						<X class="h-3 w-3" />
					</button>
				</Badge>
			{/each}
		</div>
	{/if}
</div>
