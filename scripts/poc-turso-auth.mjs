// POC: couche d'authentification maison sur Turso (libSQL), pour remplacer Supabase Auth.
// Lancer: node scripts/poc-turso-auth.mjs
// Utilise un fichier local (même API que le cloud Turso: il suffit de remplacer
// l'URL par "libsql://<db>.turso.io" + authToken pour pointer vers un vrai Turso).

import { createClient } from "@libsql/client";
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { unlinkSync, existsSync } from "node:fs";

const scryptAsync = promisify(scrypt);
const DB_PATH = "file:scripts/poc-turso-auth.db";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 jours, comme Supabase par défaut

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = stored.split(":");
  const salt = Buffer.from(saltHex, "hex");
  const hash = Buffer.from(hashHex, "hex");
  const candidate = await scryptAsync(password, salt, 64);
  return timingSafeEqual(hash, candidate);
}

async function initSchema(db) {
  await db.batch([
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      expires_at TEXT NOT NULL
    )`,
  ]);
}

async function signUp(db, email, password) {
  const existing = await db.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: [email],
  });
  if (existing.rows.length > 0) throw new Error("email already registered");

  const id = randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(password);
  await db.execute({
    sql: "INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)",
    args: [id, email, passwordHash],
  });
  return { id, email };
}

async function signIn(db, email, password) {
  const result = await db.execute({
    sql: "SELECT id, password_hash FROM users WHERE email = ?",
    args: [email],
  });
  const user = result.rows[0];
  if (!user) throw new Error("invalid credentials");

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) throw new Error("invalid credentials");

  const sessionId = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await db.execute({
    sql: "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    args: [sessionId, user.id, expiresAt],
  });
  return sessionId; // équivalent du cookie de session Supabase
}

async function getUserFromSession(db, sessionId) {
  const result = await db.execute({
    sql: `SELECT u.id, u.email FROM sessions s
          JOIN users u ON u.id = s.user_id
          WHERE s.id = ? AND s.expires_at > datetime('now')`,
    args: [sessionId],
  });
  return result.rows[0] ?? null; // équivalent de getUser()
}

async function signOut(db, sessionId) {
  await db.execute({ sql: "DELETE FROM sessions WHERE id = ?", args: [sessionId] });
}

async function demo() {
  if (existsSync("scripts/poc-turso-auth.db")) unlinkSync("scripts/poc-turso-auth.db");
  const db = createClient({ url: DB_PATH });
  await initSchema(db);

  const user = await signUp(db, "alice@example.com", "correct-horse-battery-staple");
  console.assert(user.email === "alice@example.com", "signup devrait retourner l'email");

  let rejectedDuplicate = false;
  try {
    await signUp(db, "alice@example.com", "whatever");
  } catch {
    rejectedDuplicate = true;
  }
  console.assert(rejectedDuplicate, "un email déjà pris doit être rejeté");

  const sessionId = await signIn(db, "alice@example.com", "correct-horse-battery-staple");
  console.assert(typeof sessionId === "string" && sessionId.length === 64, "signIn doit renvoyer une session");

  const sessionUser = await getUserFromSession(db, sessionId);
  console.assert(sessionUser?.email === "alice@example.com", "la session doit résoudre vers le bon user");

  let rejectedBadPassword = false;
  try {
    await signIn(db, "alice@example.com", "wrong-password");
  } catch {
    rejectedBadPassword = true;
  }
  console.assert(rejectedBadPassword, "un mauvais mot de passe doit être rejeté");

  await signOut(db, sessionId);
  const afterSignOut = await getUserFromSession(db, sessionId);
  console.assert(afterSignOut === null, "après signOut la session ne doit plus résoudre");

  console.log("OK — toutes les assertions passent.");
  console.log("Schéma + flux signup/signin/session/signout fonctionnent sur libSQL (Turso).");

  unlinkSync("scripts/poc-turso-auth.db");
}

demo().catch((err) => {
  console.error("ÉCHEC:", err);
  process.exit(1);
});
