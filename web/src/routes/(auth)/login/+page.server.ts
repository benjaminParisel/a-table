import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { signIn } from '$lib/server/auth';
import type { Actions } from './$types';

const loginSchema = z.object({
	email: z.string().email('Email invalide'),
	password: z.string().min(1, 'Mot de passe requis')
});

export const actions: Actions = {
	default: async (event) => {
		const formData = await event.request.formData();
		const parsed = loginSchema.safeParse({
			email: formData.get('email'),
			password: formData.get('password')
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0].message, email: formData.get('email') });
		}

		try {
			await signIn(event, parsed.data.email, parsed.data.password);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Erreur interne du serveur';
			return fail(401, { error: message, email: parsed.data.email });
		}

		redirect(303, '/recipes');
	}
};
