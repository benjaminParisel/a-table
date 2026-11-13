import { createClient, type Client } from "@libsql/client";

let client: Client | undefined;

export function getDb(): Client {
  if (client) return client;

  const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
  const authToken = process.env.TURSO_AUTH_TOKEN;

  client = createClient(
    url.startsWith("file:") ? { url } : { url, authToken }
  );
  // SQLite n'applique pas les ON DELETE CASCADE/SET NULL sans ce pragma.
  void client.execute("PRAGMA foreign_keys = ON");
  return client;
}
