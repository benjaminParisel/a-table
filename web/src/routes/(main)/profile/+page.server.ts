import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getDb } from '$lib/server/db';
import { hashPassword, verifyPassword } from '$lib/server/auth';
import type { Tag } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform }) => {
	const { rows } = await getDb(platform!.env.DB).execute('SELECT * FROM tags ORDER BY name');
	return { tags: rows as unknown as Tag[] };
};

const profileSchema = z.object({
	display_name: z.string().max(100).optional().nullable(),
	show_images: z.boolean().optional()
});

const passwordSchema = z
	.object({
		currentPassword: z.string().min(1, 'Le mot de passe actuel est requis'),
		password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
		confirmPassword: z.string()
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: 'Les mots de passe ne correspondent pas',
		path: ['confirmPassword']
	});

export const actions: Actions = {
	updateProfile: async ({ request, locals, platform }) => {
		const formData = await request.formData();
		const parsed = profileSchema.safeParse({
			display_name: formData.get('display_name') || null,
			show_images: formData.get('show_images') === 'on'
		});
		if (!parsed.success) return fail(400, { profileError: parsed.error.issues[0].message });

		const db = getDb(platform!.env.DB);
		const fields: string[] = [];
		const args: (string | number | null)[] = [];
		if (parsed.data.display_name !== undefined) {
			fields.push('display_name = ?');
			args.push(parsed.data.display_name);
		}
		if (parsed.data.show_images !== undefined) {
			fields.push('show_images = ?');
			args.push(parsed.data.show_images ? 1 : 0);
		}
		fields.push("updated_at = datetime('now')");
		args.push(locals.user!.id);

		await db.execute({
			sql: `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
			args
		});

		return { profileSuccess: true };
	},

	changePassword: async ({ request, locals, platform }) => {
		const formData = await request.formData();
		const parsed = passwordSchema.safeParse({
			currentPassword: formData.get('currentPassword'),
			password: formData.get('password'),
			confirmPassword: formData.get('confirmPassword')
		});
		if (!parsed.success) return fail(400, { passwordError: parsed.error.issues[0].message });

		const db = getDb(platform!.env.DB);
		const result = await db.execute({
			sql: 'SELECT password_hash FROM users WHERE id = ?',
			args: [locals.user!.id]
		});
		const currentHash = result.rows[0]?.password_hash as string | undefined;
		if (!currentHash || !(await verifyPassword(parsed.data.currentPassword, currentHash))) {
			return fail(400, { passwordError: 'Mot de passe actuel incorrect' });
		}

		const newHash = await hashPassword(parsed.data.password);
		await db.execute({
			sql: "UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?",
			args: [newHash, locals.user!.id]
		});

		return { passwordSuccess: true };
	}
};
