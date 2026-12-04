<script lang="ts">
	import Navbar from '$lib/components/layout/navbar.svelte';
	import BottomNav from '$lib/components/layout/bottom-nav.svelte';
	import { setFavoritesContext } from '$lib/stores/favorites.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	setFavoritesContext(data.favoriteIds);
</script>

<div class="min-h-screen bg-background">
	<Navbar user={data.user} />
	<main class="container px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-6">
		{@render children()}
	</main>
	<BottomNav />
</div>
