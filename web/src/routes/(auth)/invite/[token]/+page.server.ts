import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { acceptInvite, signIn } from '$lib/server/auth';
import type { Actions } from './$types';

const acceptSchema = z
	.object({
		password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
		confirmPassword: z.string()
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: 'Les mots de passe ne correspondent pas',
		path: ['confirmPassword']
	});

export const actions: Actions = {
	default: async (event) => {
		const formData = await event.request.formData();
		const parsed = acceptSchema.safeParse({
			password: formData.get('password'),
			confirmPassword: formData.get('confirmPassword')
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0].message });
		}

		try {
			const { email } = await acceptInvite(event, event.params.token, parsed.data.password);
			await signIn(event, email, parsed.data.password);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Erreur interne du serveur';
			return fail(400, { error: message });
		}

		redirect(303, '/recipes');
	}
};
