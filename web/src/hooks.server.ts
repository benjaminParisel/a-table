import { redirect, type Handle } from '@sveltejs/kit';
import { getUser } from '$lib/server/auth';

const PUBLIC_PATHS = ['/login'];
const isPublic = (pathname: string) =>
	PUBLIC_PATHS.includes(pathname) ||
	pathname.startsWith('/invite/') ||
	pathname.startsWith('/api/images/');

// Garde d'accès globale : remplace le layout gate de l'app Next.js
// (app/(main)/layout.tsx + app/(auth)/login/page.tsx), avec la même logique :
// pas de session -> redirige vers /login ; déjà connecté sur /login -> /recipes.
export const handle: Handle = async ({ event, resolve }) => {
	const user = await getUser(event);
	event.locals.user = user;

	const { pathname } = event.url;

	if (!user && !isPublic(pathname)) {
		redirect(303, '/login');
	}
	if (user && pathname === '/login') {
		redirect(303, '/recipes');
	}

	return resolve(event);
};
