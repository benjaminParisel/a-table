// Migration en LECTURE SEULE depuis Supabase Postgres vers la D1 locale.
// Périmètre : categories, tags, recipes, recipe_tags (pas profiles/favorites,
// cf. décision "ré-inviter tout le monde" — created_by est mis à NULL).
// N'exécute que des SELECT côté Postgres.
// Nécessite Node >=22.5 (node:sqlite) : exécuter avec Node 22+/24 si le node
// par défaut du poste est plus ancien.
// Usage: node scripts/migrate-postgres-to-d1.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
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
const d1 = new DatabaseSync(
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject/4e027985a0270d7a8f75645d02129c3af064010323c94f444d881059494df72d.sqlite"
);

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
  d1.exec("BEGIN");
  d1.exec("DELETE FROM recipe_tags");
  d1.exec("DELETE FROM recipes");
  d1.exec("DELETE FROM tags");
  d1.exec("DELETE FROM categories");

  const insertCategory = d1.prepare(
    "INSERT INTO categories (id, name, slug, display_order, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  for (const c of categories) {
    insertCategory.run(c.id, c.name, c.slug, c.display_order, toSqliteDate(c.created_at));
  }

  const insertTag = d1.prepare(
    "INSERT INTO tags (id, name, slug, created_at) VALUES (?, ?, ?, ?)"
  );
  for (const t of tags) {
    insertTag.run(t.id, t.name, t.slug, toSqliteDate(t.created_at));
  }

  // created_by -> NULL : les comptes Supabase ne sont pas migrés (mots de passe
  // non portables), les utilisateurs seront réinvités avec de nouveaux id.
  const insertRecipe = d1.prepare(`
    INSERT INTO recipes
      (id, title, slug, description, ingredients, instructions, prep_time,
       cook_time, servings, image_url, category_id, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `);
  for (const r of recipes) {
    insertRecipe.run(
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
      toSqliteDate(r.updated_at)
    );
  }

  const insertRecipeTag = d1.prepare(
    "INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)"
  );
  for (const rt of recipeTags) {
    insertRecipeTag.run(rt.recipe_id, rt.tag_id);
  }

  d1.exec("COMMIT");

  const counts = d1
    .prepare(
      "SELECT (SELECT COUNT(*) FROM categories) as categories, (SELECT COUNT(*) FROM tags) as tags, (SELECT COUNT(*) FROM recipes) as recipes, (SELECT COUNT(*) FROM recipe_tags) as recipe_tags"
    )
    .get();
  console.log("D1 locale après import :", counts);
} catch (err) {
  d1.exec("ROLLBACK");
  throw err;
} finally {
  await pgClient.end();
  d1.close();
}
