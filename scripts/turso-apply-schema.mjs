// Applique lib/turso/schema.sql sur la base pointée par TURSO_DATABASE_URL
// (ou file:local.db par défaut). Usage: node scripts/turso-apply-schema.mjs
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
const authToken = process.env.TURSO_AUTH_TOKEN;

const db = createClient(url.startsWith("file:") ? { url } : { url, authToken });
const sql = readFileSync(new URL("../lib/turso/schema.sql", import.meta.url), "utf8");

await db.executeMultiple(sql);
console.log(`Schéma appliqué sur ${url}`);
