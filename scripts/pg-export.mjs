// Connexion en LECTURE SEULE à Supabase Postgres pour exporter les données
// (categories, tags, recipes, recipe_tags) vers la D1 locale.
// N'exécute jamais que des requêtes de lecture. Usage: node scripts/pg-export.mjs [--check]
import { readFileSync } from "node:fs";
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

const env = loadEnvFile(new URL("../postgres.env", import.meta.url));

const client = new pg.Client({
  host: env.HOST,
  port: Number(env.PORT),
  database: env.DBNAME,
  user: env.LOGIN,
  password: env.PASSWORD,
  ssl: { rejectUnauthorized: false },
});

await client.connect();

try {
  // Force une session en lecture seule au niveau Postgres : toute tentative
  // d'écriture (même accidentelle) échouera côté serveur.
  await client.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");

  if (process.argv.includes("--check")) {
    const { rows } = await client.query(
      `SELECT table_name, (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) as cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int as count
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    );
    console.table(rows);
  } else {
    console.log("Utilise --check pour un aperçu, ou importe ce module depuis un autre script.");
  }
} finally {
  await client.end();
}

export { loadEnvFile };
