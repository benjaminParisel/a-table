// Vérif Phase 0 : le schéma s'applique et chaque table accepte une ligne de test.
// Usage: node scripts/verify-phase0.mjs
import { readFileSync, existsSync, unlinkSync } from "node:fs";
import { createClient } from "@libsql/client";

const DB_PATH = "scripts/verify-phase0.db";
if (existsSync(DB_PATH)) unlinkSync(DB_PATH);

const db = createClient({ url: `file:${DB_PATH}` });
const schema = readFileSync(new URL("../lib/turso/schema.sql", import.meta.url), "utf8");
await db.executeMultiple(schema);

await db.execute({
  sql: "INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)",
  args: ["u1", "test@example.com", "hash"],
});
await db.execute({
  sql: "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, datetime('now', '+1 day'))",
  args: ["s1", "u1"],
});
await db.execute({
  sql: "INSERT INTO login_attempts (email, count) VALUES (?, ?)",
  args: ["test@example.com", 1],
});
await db.execute({
  sql: "INSERT INTO invites (token, email, expires_at) VALUES (?, ?, datetime('now', '+7 day'))",
  args: ["tok1", "invitee@example.com"],
});

const category = await db.execute("SELECT id FROM categories LIMIT 1");
const tag = await db.execute("SELECT id FROM tags LIMIT 1");
console.assert(category.rows.length > 0, "les catégories par défaut doivent être seedées");
console.assert(tag.rows.length > 0, "les tags par défaut doivent être seedés");

await db.execute({
  sql: `INSERT INTO recipes (id, title, slug, category_id, created_by)
        VALUES (?, ?, ?, ?, ?)`,
  args: ["r1", "Test", "test", category.rows[0].id, "u1"],
});
await db.execute({
  sql: "INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)",
  args: ["r1", tag.rows[0].id],
});

const recipe = await db.execute("SELECT * FROM recipes WHERE id = 'r1'");
console.assert(recipe.rows[0].title === "Test", "la recette insérée doit être lisible");

console.log("OK — schéma + insert de test sur les 7 tables.");
unlinkSync(DB_PATH);
