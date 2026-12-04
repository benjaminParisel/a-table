// Portage de lib/db/auth.ts (app Next.js) vers SvelteKit : même logique
// (scrypt, sessions en D1, rate limiting, invitations), mais les cookies et
// le binding D1 viennent de l'event SvelteKit (event.cookies, event.platform)
// plutôt que de next/headers + getCloudflareContext().
import type { RequestEvent } from '@sveltejs/kit';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getDb, type Db } from './db';

const scryptAsync = promisify(scrypt) as (
	password: string,
	salt: Buffer,
	keylen: number
) => Promise<Buffer>;

const SESSION_COOKIE = 'session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 jours
const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 jours pour accepter une invitation
const MAX_LOGIN_ATTEMPTS = 6;
const LOCKOUT_MS = 1000 * 60 * 15; // 15 minutes

export interface SessionUser {
	id: string;
	email: string;
	display_name: string | null;
	role: 'admin' | 'user';
	show_images: boolean;
	created_at: string;
	updated_at: string;
}

export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const hash = await scryptAsync(password, salt, 64);
	return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [saltHex, hashHex] = stored.split(':');
	const salt = Buffer.from(saltHex, 'hex');
	const hash = Buffer.from(hashHex, 'hex');
	const candidate = await scryptAsync(password, salt, 64);
	return hash.length === candidate.length && timingSafeEqual(hash, candidate);
}

// Hash factice (jamais valide), utilisé quand l'email n'existe pas, pour que
// signIn() prenne le même temps que l'email existe ou non.
const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

function rowToUser(row: Record<string, unknown>): SessionUser {
	return {
		id: row.id as string,
		email: row.email as string,
		display_name: (row.display_name as string | null) ?? null,
		role: row.role as 'admin' | 'user',
		show_images: Boolean(row.show_images),
		created_at: row.created_at as string,
		updated_at: row.updated_at as string
	};
}

function db(event: RequestEvent): Db {
	return getDb(event.platform!.env.DB);
}

async function assertNotLocked(d: Db, email: string) {
	const result = await d.execute({
		sql: 'SELECT locked_until FROM login_attempts WHERE email = ?',
		args: [email]
	});
	const lockedUntil = result.rows[0]?.locked_until as string | undefined;
	if (lockedUntil && new Date(lockedUntil) > new Date()) {
		throw new Error('Trop de tentatives, réessayez plus tard');
	}
}

async function recordFailedAttempt(d: Db, email: string) {
	const result = await d.execute({
		sql: 'SELECT count FROM login_attempts WHERE email = ?',
		args: [email]
	});
	const next = ((result.rows[0]?.count as number) ?? 0) + 1;
	const lockedUntil =
		next >= MAX_LOGIN_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;

	await d.execute({
		sql: `INSERT INTO login_attempts (email, count, locked_until) VALUES (?, ?, ?)
          ON CONFLICT(email) DO UPDATE SET count = excluded.count, locked_until = excluded.locked_until`,
		args: [email, next, lockedUntil]
	});
}

async function clearAttempts(d: Db, email: string) {
	await d.execute({ sql: 'DELETE FROM login_attempts WHERE email = ?', args: [email] });
}

export async function signIn(event: RequestEvent, email: string, password: string): Promise<void> {
	const d = db(event);
	await assertNotLocked(d, email);

	const result = await d.execute({
		sql: 'SELECT id, password_hash FROM users WHERE email = ?',
		args: [email]
	});
	const user = result.rows[0];
	const ok = await verifyPassword(password, user ? (user.password_hash as string) : DUMMY_HASH);

	if (!ok) {
		await recordFailedAttempt(d, email);
		throw new Error('Email ou mot de passe incorrect');
	}
	await clearAttempts(d, email);

	const sessionId = randomBytes(32).toString('hex');
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await d.execute({
		sql: 'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)',
		args: [sessionId, user.id, expiresAt.toISOString()]
	});

	event.cookies.set(SESSION_COOKIE, sessionId, {
		path: '/',
		httpOnly: true,
		secure: !import.meta.env.DEV,
		sameSite: 'lax',
		expires: expiresAt
	});
}

export async function signOut(event: RequestEvent): Promise<void> {
	const sessionId = event.cookies.get(SESSION_COOKIE);
	if (sessionId) {
		await db(event).execute({ sql: 'DELETE FROM sessions WHERE id = ?', args: [sessionId] });
	}
	event.cookies.delete(SESSION_COOKIE, { path: '/' });
}

export async function getUser(event: RequestEvent): Promise<SessionUser | null> {
	const sessionId = event.cookies.get(SESSION_COOKIE);
	if (!sessionId) return null;

	const d = db(event);
	const result = await d.execute({
		sql: `SELECT u.* FROM sessions s
          JOIN users u ON u.id = s.user_id
          WHERE s.id = ? AND s.expires_at > datetime('now')`,
		args: [sessionId]
	});
	const row = result.rows[0];
	if (!row) return null;

	// Expiration glissante : la session se prolonge tant qu'elle est utilisée.
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
	await d.execute({
		sql: 'UPDATE sessions SET expires_at = ? WHERE id = ?',
		args: [expiresAt, sessionId]
	});

	return rowToUser(row);
}

export async function getProfile(event: RequestEvent): Promise<SessionUser | null> {
	return getUser(event);
}

export async function isAdmin(event: RequestEvent): Promise<boolean> {
	const user = await getProfile(event);
	return user?.role === 'admin';
}

export async function createInvite(
	event: RequestEvent,
	email: string,
	role: 'admin' | 'user' = 'user'
): Promise<string> {
	const token = randomBytes(24).toString('hex');
	const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
	await db(event).execute({
		sql: 'INSERT INTO invites (token, email, role, expires_at) VALUES (?, ?, ?, ?)',
		args: [token, email, role, expiresAt]
	});
	return token;
}

export async function acceptInvite(
	event: RequestEvent,
	token: string,
	password: string
): Promise<{ id: string; email: string }> {
	const d = db(event);
	const result = await d.execute({
		sql: `SELECT email, role FROM invites
          WHERE token = ? AND used_at IS NULL AND expires_at > datetime('now')`,
		args: [token]
	});
	const invite = result.rows[0];
	if (!invite) throw new Error('Invitation invalide ou expirée');

	const email = invite.email as string;
	const existing = await d.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] });
	if (existing.rows[0]) throw new Error('Un compte existe déjà pour cet email');

	const id = randomUUID();
	const passwordHash = await hashPassword(password);
	await d.batch([
		{
			sql: 'INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)',
			args: [id, email, passwordHash, invite.role]
		},
		{ sql: "UPDATE invites SET used_at = datetime('now') WHERE token = ?", args: [token] }
	]);

	return { id, email };
}
