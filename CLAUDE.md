# À Table! - Guide de développement

## Stack technique

- Next.js 16.4.6 (épinglé — voir note ci-dessous) + React 19 + TypeScript
- Tailwind CSS 4
- Cloudflare Workers (via `@opennextjs/cloudflare`) + Cloudflare D1 (SQLite) pour la base
  + Cloudflare R2 pour le stockage des images de recettes
- Authentification maison (`lib/db/auth.ts` : scrypt, sessions en DB, rate limiting) — pas de service tiers
- Aucune dépendance à Supabase (entièrement retiré — voir Historique)
- shadcn/ui components
- Icônes: Lucide React
- Groq (llama-3.3-70b) pour l'extraction de recette depuis un document importé

> **Next.js épinglé à `16.4.6`** (pas de `^`) : la 16.5.0 a une régression avec
> `@opennextjs/cloudflare` (500 systématique, issue upstream #1530, non corrigée).
> Désépingler dès qu'un correctif sort côté `@opennextjs/cloudflare`.

## Historique

Le projet a migré de Supabase (Postgres + Auth + Storage) vers Cloudflare
Workers + D1 (base/auth) + R2 (stockage d'images) — plus aucune dépendance à
Supabase. Voir `tasks/plan.md`/`tasks/todo.md` pour le détail de la migration,
les bugs trouvés en route et les décisions prises. Le dossier `supabase/`
(schema.sql, migrations) reste comme référence historique du schéma d'origine,
il n'est plus utilisé par l'app.

## Patterns à suivre

### API Routes

- Validation avec Zod
- Utiliser `getUser`/`getProfile`/`isAdmin` de `@/lib/db/auth`, `getDb` de `@/lib/db/client`
- Requêtes SQL paramétrées : `getDb().execute({ sql, args })` / `.batch([...])`
- Retourner `NextResponse.json()`
- Gestion d'erreurs standardisée

### Composants

- Client components: `"use client"` en haut du fichier
- Server components: par défaut dans `app/`
- UI: utiliser shadcn/ui (`@/components/ui/`)

### Base de données

- Ingrédients stockés en texte brut séparé par `\n`
- Relations many-to-many via tables de junction
- Pas de RLS (SQLite/D1) : les règles d'accès ("connecté", "admin", "propriétaire")
  sont appliquées en code, dans `lib/db/auth.ts` et les routes API
- D1 limite le nombre de paramètres liés par requête : éviter un `IN (?,?,?...)`
  avec un paramètre par ligne sur une table qui grandit (recipes) — préférer
  charger la table de jonction entière et grouper en JS (voir
  `lib/db/queries.ts#fetchAllTagsByRecipe`)

## Commandes utiles

```bash
pnpm dev          # Serveur de développement (next dev, binding D1 local via initOpenNextCloudflareForDev)
pnpm cf:preview   # Build + preview sous le vrai runtime Cloudflare Workers (plus lent, plus fidèle)
pnpm build        # Build production (next build)
pnpm lint         # Linting
```

`wrangler` exige Node >=22.12 ; si le `node` par défaut du poste est plus
ancien, préfixer les commandes wrangler/opennextjs-cloudflare avec
`export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"` (ou équivalent).

## Structure du projet

```
app/
├── (main)/       # Pages avec layout principal (gate d'auth : redirect si pas de session)
├── (auth)/       # Login, acceptation d'invitation (gate inverse : redirect si déjà connecté)
├── api/          # API routes
components/
├── ui/           # shadcn/ui components
├── auth/         # Formulaire de login (extrait du Server Component page.tsx)
├── recipes/      # Composants recettes
├── menu/         # Composants menu
lib/
├── db/           # Client D1 (client.ts), auth maison (auth.ts), schéma (schema.sql),
│                 # helpers de requêtes partagés (queries.ts)
├── cache.ts      # Utilitaires de cache
├── utils.ts      # Fonctions utilitaires
types/
└── index.ts      # Types TypeScript globaux
supabase/         # Référence historique (schéma Postgres d'origine), plus utilisé par l'app
├── schema.sql
└── migrations/
scripts/
├── pg-export.mjs               # Connexion lecture seule à l'ancienne base Supabase
├── migrate-postgres-to-d1.mjs  # Migration ponctuelle des données vers D1 (node:sqlite)
└── migrate-images-to-r2.mjs    # Migration ponctuelle des images Supabase Storage → R2
```

## Images de recettes (R2)

- Upload : `app/api/upload/route.ts` (POST file / DELETE url) — côté serveur,
  via le binding R2 `RECIPE_IMAGES` (`wrangler.jsonc`). Le navigateur ne touche
  jamais directement R2.
- Affichage : `app/api/images/[...key]/route.ts` — sert l'objet R2 avec son
  Content-Type, cache immuable (clé horodatée, jamais réutilisée).
- `recipes.image_url` stocke un chemin relatif (`/api/images/...`), pas une URL
  absolue — fonctionne sans config `next/image` (`remotePatterns`), quel que
  soit le domaine (dev, preview, prod).
