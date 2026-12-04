<script lang="ts">
	import { page } from '$app/state';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import Heart from '@lucide/svelte/icons/heart';
	import Search from '@lucide/svelte/icons/search';
	import User from '@lucide/svelte/icons/user';
	import { cn } from '$lib/utils';

	const navItems = [
		{ href: '/recipes', label: 'Recettes', icon: BookOpen },
		{ href: '/menu', label: 'Menu', icon: ChefHat },
		{ href: '/search-ingredients', label: 'Recherche', icon: Search },
		{ href: '/favorites', label: 'Favoris', icon: Heart },
		{ href: '/profile', label: 'Profil', icon: User }
	];
</script>

<nav
	class="fixed right-0 bottom-0 left-0 z-50 border-t bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 md:hidden"
>
	<div class="flex h-16 items-center justify-around">
		{#each navItems as item (item.href)}
			{@const isActive = page.url.pathname.startsWith(item.href)}
			{@const Icon = item.icon}
			<a
				href={item.href}
				class={cn(
					'flex min-w-[64px] flex-col items-center justify-center gap-1 rounded-lg px-3 py-2 transition-colors',
					isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
				)}
			>
				<Icon class={cn('h-6 w-6', isActive && 'fill-primary/20')} />
				<span class="text-xs font-medium">{item.label}</span>
			</a>
		{/each}
	</div>
	<div class="h-[env(safe-area-inset-bottom)]"></div>
</nav>
