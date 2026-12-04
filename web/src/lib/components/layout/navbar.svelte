<script lang="ts">
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import User from '@lucide/svelte/icons/user';
	import Settings from '@lucide/svelte/icons/settings';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { APP_NAME } from '$lib/constants';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Avatar, AvatarFallback } from '$lib/components/ui/avatar';
	import ThemeToggle from '$lib/components/theme-toggle.svelte';
	import type { SessionUser } from '$lib/server/auth';

	let { user }: { user: SessionUser | null } = $props();

	const initials = $derived(
		user?.display_name
			? user.display_name
					.split(' ')
					.map((n) => n[0])
					.join('')
					.toUpperCase()
			: (user?.email?.charAt(0).toUpperCase() ?? 'U')
	);
</script>

<header
	class="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60"
>
	<div class="container flex h-14 items-center">
		<a href="/recipes" class="flex items-center space-x-2 px-4 py-4">
			<ChefHat class="h-7 w-7 text-primary" />
			<span class="text-lg font-bold text-primary">{APP_NAME}</span>
		</a>

		<nav class="ml-8 hidden items-center space-x-6 text-sm font-medium md:flex">
			<a href="/recipes" class="transition-colors hover:text-primary">Recettes</a>
			<a href="/menu" class="transition-colors hover:text-primary">Menu</a>
			<a href="/search-ingredients" class="transition-colors hover:text-primary">Par ingrédients</a>
			<a href="/favorites" class="transition-colors hover:text-primary">Favoris</a>
			{#if user?.role === 'admin'}
				<a href="/admin" class="transition-colors hover:text-primary">Admin</a>
			{/if}
		</nav>

		<div class="flex flex-1 items-center justify-end space-x-2">
			<ThemeToggle />
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant="ghost"
							class="relative hidden h-10 w-10 rounded-full md:flex"
						>
							<Avatar class="h-10 w-10">
								<AvatarFallback class="bg-primary text-sm text-primary-foreground">
									{initials}
								</AvatarFallback>
							</Avatar>
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-56" align="end">
					<DropdownMenu.Label class="font-normal">
						<div class="flex flex-col space-y-1">
							<p class="text-sm leading-none font-medium">{user?.display_name || 'Utilisateur'}</p>
							<p class="text-xs leading-none text-muted-foreground">{user?.email}</p>
						</div>
					</DropdownMenu.Label>
					<DropdownMenu.Separator />
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<a {...props} href="/profile"><User class="mr-2 h-4 w-4" />Mon profil</a>
						{/snippet}
					</DropdownMenu.Item>
					{#if user?.role === 'admin'}
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a {...props} href="/admin"><Settings class="mr-2 h-4 w-4" />Administration</a>
							{/snippet}
						</DropdownMenu.Item>
					{/if}
					<DropdownMenu.Separator />
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<form {...props} method="POST" action="/logout" class="contents">
								<button type="submit" class="flex w-full items-center">
									<LogOut class="mr-2 h-4 w-4" />Se déconnecter
								</button>
							</form>
						{/snippet}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>
</header>
