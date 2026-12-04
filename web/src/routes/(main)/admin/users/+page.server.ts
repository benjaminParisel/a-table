import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { createInvite } from '$lib/server/auth';
import type { Profile } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform }) => {
	const { rows } = await getDb(platform!.env.DB).execute(
		`SELECT id, email, display_name, role, show_images, created_at, updated_at
		 FROM users ORDER BY created_at DESC`
	);
	return { users: rows as unknown as Profile[] };
};

const inviteSchema = z.object({
	email: z.string().email('Email invalide'),
	role: z.enum(['user', 'admin']).default('user')
});

const roleSchema = z.object({ role: z.enum(['user', 'admin']) });

export const actions: Actions = {
	invite: async (event) => {
		const formData = await event.request.formData();
		const parsed = inviteSchema.safeParse({
			email: formData.get('email'),
			role: formData.get('role') || 'user'
		});
		if (!parsed.success) return fail(400, { inviteError: parsed.error.issues[0].message });

		const db = getDb(event.platform!.env.DB);
		const existing = await db.execute({
			sql: 'SELECT id FROM users WHERE email = ?',
			args: [parsed.data.email]
		});
		if (existing.rows.length > 0) {
			return fail(400, { inviteError: 'Un utilisateur avec cet email existe déjà' });
		}

		const token = await createInvite(event, parsed.data.email, parsed.data.role);
		const inviteUrl = `${event.url.origin}/invite/${token}`;
		return { inviteUrl };
	},

	updateRole: async ({ request, locals, platform }) => {
		const formData = await request.formData();
		const id = formData.get('id') as string;
		const parsed = roleSchema.safeParse({ role: formData.get('role') });
		if (!parsed.success) return fail(400, { roleError: parsed.error.issues[0].message });
		if (locals.user!.id === id)
			return fail(400, { roleError: 'Vous ne pouvez pas modifier votre propre rôle' });

		await getDb(platform!.env.DB).execute({
			sql: "UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?",
			args: [parsed.data.role, id]
		});
		return { roleSuccess: true };
	},

	delete: async ({ request, locals, platform }) => {
		const formData = await request.formData();
		const id = formData.get('id') as string;
		if (locals.user!.id === id) {
			return fail(400, { deleteError: 'Vous ne pouvez pas supprimer votre propre compte' });
		}

		await getDb(platform!.env.DB).execute({ sql: 'DELETE FROM users WHERE id = ?', args: [id] });
		return { deleteSuccess: true };
	}
};
