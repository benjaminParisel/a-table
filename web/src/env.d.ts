// GROQ_API_KEY est un secret (posé via `wrangler secret put` en prod, lu depuis
// `.dev.vars` en local) — ce n'est pas un binding Cloudflare déclaré dans
// wrangler.jsonc, donc `wrangler types` ne le génère pas dans
// worker-configuration.d.ts. On complète ici l'interface globale `Env` (déclarée
// dans ce fichier généré) plutôt que de modifier un fichier généré.
interface Env {
	GROQ_API_KEY: string;
}
