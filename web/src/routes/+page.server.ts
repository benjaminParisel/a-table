import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// "/" redirige vers /recipes (utilisateur anonyme déjà redirigé vers /login
// par hooks.server.ts avant d'arriver ici).
export const load: PageServerLoad = () => {
	redirect(303, '/recipes');
};
