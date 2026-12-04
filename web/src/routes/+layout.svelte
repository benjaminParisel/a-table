<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { ModeWatcher } from 'mode-watcher';
	import { Toaster } from '$lib/components/ui/sonner';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>À Table ! - Recettes de famille</title>
	<meta name="description" content="Application de gestion et partage de recettes familiales" />
</svelte:head>

<ModeWatcher />
<Toaster position="bottom-right" richColors />

{@render children()}
