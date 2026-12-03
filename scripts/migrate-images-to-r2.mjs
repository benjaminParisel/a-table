// Migre les images de recettes déjà hébergées sur Supabase Storage (URLs
// publiques, pas besoin de credentials) vers R2 local, et met à jour
// recipes.image_url dans la D1 locale en conséquence.
// Usage: node scripts/migrate-images-to-r2.mjs
import { DatabaseSync } from "node:sqlite";

const d1 = new DatabaseSync(
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject/4e027985a0270d7a8f75645d02129c3af064010323c94f444d881059494df72d.sqlite"
);

// Pas d'API JS simple pour écrire dans le R2 local en dehors du Worker lui-même ;
// on upload via l'API HTTP de l'app (déjà testée) plutôt que de manipuler le
// stockage interne de miniflare directement.
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin-pass-123";

async function login() {
  const res = await fetch(`${APP_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  if (!res.ok) throw new Error("login failed: " + (await res.text()));
  const cookie = res.headers.get("set-cookie");
  return cookie.split(";")[0];
}

async function main() {
  const cookie = await login();

  const recipes = d1
    .prepare("SELECT id, title, image_url FROM recipes WHERE image_url IS NOT NULL")
    .all();

  console.log(`${recipes.length} recette(s) avec une image à migrer`);

  const update = d1.prepare("UPDATE recipes SET image_url = ? WHERE id = ?");

  for (const recipe of recipes) {
    console.log(`- ${recipe.title} (${recipe.image_url})`);
    const imgRes = await fetch(recipe.image_url);
    if (!imgRes.ok) {
      console.warn(`  échec du téléchargement (${imgRes.status}), ignoré`);
      continue;
    }
    const blob = await imgRes.blob();
    const ext = recipe.image_url.split(".").pop().split("?")[0];

    const formData = new FormData();
    formData.append("file", blob, `migrated.${ext}`);

    const uploadRes = await fetch(`${APP_URL}/api/upload`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    });
    if (!uploadRes.ok) {
      console.warn(`  échec de l'upload R2 (${uploadRes.status}), ignoré`);
      continue;
    }
    const { url } = await uploadRes.json();
    update.run(url, recipe.id);
    console.log(`  -> ${url}`);
  }
}

await main();
d1.close();
console.log("Terminé.");
