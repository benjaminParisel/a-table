// Migration en LECTURE SEULE depuis Supabase Postgres vers la D1 locale.
// Périmètre : categories, tags, recipes, recipe_tags (pas profiles/favorites,
// cf. décision "ré-inviter tout le monde" — created_by est mis à NULL).
// N'exécute que des SELECT côté Postgres. Usage: node scripts/migrate-postgres-to-d1.mjs
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import pg from "pg";

function loadEnvFile(path) {
  const content = readFileSync(path, "utf8");
  const env = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1);
  }
  return env;
}

function toSqliteDate(value) {
  if (!value) return null;
  return new Date(value).toISOString().replace("T", " ").slice(0, 19);
}

const env = loadEnvFile(new URL("../postgres.env", import.meta.url));
const pgClient = new pg.Client({
  host: env.HOST,
  port: Number(env.PORT),
  database: env.DBNAME,
  user: env.LOGIN,
  password: env.PASSWORD,
  ssl: { rejectUnauthorized: false },
});

// Base D1 locale (miniflare) utilisée par `wrangler dev`/`pnpm dev`/`pnpm cf:preview`.
const d1 = createClient({
  url: "file:.wrangler/state/v3/d1/miniflare-D1DatabaseObject/4e027985a0270d7a8f75645d02129c3af064010323c94f444d881059494df72d.sqlite",
});

await pgClient.connect();
await pgClient.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");

try {
  const categories = (await pgClient.query("SELECT * FROM categories")).rows;
  const tags = (await pgClient.query("SELECT * FROM tags")).rows;
  const recipes = (await pgClient.query("SELECT * FROM recipes")).rows;
  const recipeTags = (await pgClient.query("SELECT * FROM recipe_tags")).rows;

  console.log(
    `Lu depuis Supabase : ${categories.length} catégories, ${tags.length} tags, ${recipes.length} recettes, ${recipeTags.length} liaisons recipe_tags`
  );

  // Repart d'une base propre pour ces 4 tables (données de test locales uniquement).
  await d1.batch([
    { sql: "DELETE FROM recipe_tags" },
    { sql: "DELETE FROM recipes" },
    { sql: "DELETE FROM tags" },
    { sql: "DELETE FROM categories" },
  ]);

  await d1.batch(
    categories.map((c) => ({
      sql: "INSERT INTO categories (id, name, slug, display_order, created_at) VALUES (?, ?, ?, ?, ?)",
      args: [c.id, c.name, c.slug, c.display_order, toSqliteDate(c.created_at)],
    }))
  );

  await d1.batch(
    tags.map((t) => ({
      sql: "INSERT INTO tags (id, name, slug, created_at) VALUES (?, ?, ?, ?)",
      args: [t.id, t.name, t.slug, toSqliteDate(t.created_at)],
    }))
  );

  // created_by -> NULL : les comptes Supabase ne sont pas migrés (mots de passe
  // non portables), les utilisateurs seront réinvités avec de nouveaux id.
  await d1.batch(
    recipes.map((r) => ({
      sql: `INSERT INTO recipes
              (id, title, slug, description, ingredients, instructions, prep_time,
               cook_time, servings, image_url, category_id, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      args: [
        r.id,
        r.title,
        r.slug,
        r.description,
        r.ingredients,
        r.instructions,
        r.prep_time,
        r.cook_time,
        r.servings,
        r.image_url,
        r.category_id,
        toSqliteDate(r.created_at),
        toSqliteDate(r.updated_at),
      ],
    }))
  );

  await d1.batch(
    recipeTags.map((rt) => ({
      sql: "INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)",
      args: [rt.recipe_id, rt.tag_id],
    }))
  );

  const counts = await d1.execute(
    "SELECT (SELECT COUNT(*) FROM categories) as categories, (SELECT COUNT(*) FROM tags) as tags, (SELECT COUNT(*) FROM recipes) as recipes, (SELECT COUNT(*) FROM recipe_tags) as recipe_tags"
  );
  console.log("D1 locale après import :", counts.rows[0]);
} finally {
  await pgClient.end();
}
