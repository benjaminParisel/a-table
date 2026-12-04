# Todo — Migration Turso

Voir `tasks/plan.md` pour le contexte complet.

## Phase 0 — Fondations
- [x] `lib/turso/client.ts` (client libSQL, fichier local en dev / URL+token en prod)
- [x] `lib/turso/schema.sql` (users, sessions, login_attempts, invites, categories, tags, recipes, recipe_tags)
- [x] Script de migration de données Postgres → Turso (finalement fait vers D1, pas Turso —
      voir `scripts/migrate-postgres-to-d1.mjs`, 2026-12-03)
- [x] Vérif : schéma s'applique sur un fichier local, insert de test par table (`scripts/verify-phase0.mjs`)

## Phase 1 — Auth core
- [x] `lib/turso/auth.ts` : hash/verify (scrypt), signIn/signOut, getUser/getProfile/isAdmin
- [x] Rate limiting login (table `login_attempts`)
- [x] Cookies httpOnly/secure/sameSite + expiration glissante
- [x] `proxy.ts` + `lib/turso/proxy.ts` (remplace `lib/supabase/proxy.ts`)
- [x] `app/(auth)/login/page.tsx` → poste vers `POST /api/auth/login`
- [x] `POST /api/auth/logout`
- [x] Vérif manuelle : login ok/ko, page protégée, logout, re-accès bloqué, verrouillage après 6 échecs

## Phase 2 — Admin & compte
- [x] Table `invites` + `app/api/admin/invite` génère un lien à usage unique
- [x] `app/(auth)/invite/[token]/page.tsx` (définir mot de passe, consomme le token)
- [x] `app/api/admin/users/[id]` réécrit (patch rôle / delete), garde-fous auto-modif conservés
- [x] `app/api/profile/password` : vérif ancien mot de passe via `verifyPassword()`
- [x] `app/api/profile` (GET/PATCH) portée vers Turso
- [x] Vérif : invite → accept (auto-login) → token à usage unique ; changement de rôle ; auto-modif/suppression bloquées ; suppression d'un autre utilisateur
- [x] Bug trouvé et corrigé en testant : `RETURNING *` / `SELECT *` exposaient `password_hash` dans les réponses JSON (profile PATCH, admin role PATCH, liste admin) — colonnes explicites partout maintenant

## Phase 3 — Portage des données
- [x] `lib/cache.ts`, `components/layout/navbar.tsx` (logout)
- [x] Découverte : 2 tables manquaient au schéma (`favorite_recipes`, `favorite_menus`,
      trouvées dans les migrations Supabase 002/004/007/008) — ajoutées à `lib/turso/schema.sql`,
      vraie isolation par `user_id` contrairement aux autres tables
- [x] `app/api/categories`, `app/api/tags` (+ `[id]`), pages admin categories/tags
- [x] `app/api/recipes` (+ `[id]`, `favorites`, `search-by-ingredients`) — `import` ne touche pas la DB, rien à porter
- [x] `app/api/menu/generate`, `app/api/menu/favorite`, pages menu/favorites/profile/admin/layout
- [x] Bug trouvé et corrigé : les id générés par le schéma (`lower(hex(randomblob(16)))`) n'étaient
      pas au format UUID, alors que les validations zod (`z.string().uuid()`) l'exigent sur
      category_id/tag_ids/recipe_id — cassait la création de recette, le tagging, les favoris.
      Corrigé avec une expression SQL qui génère un vrai UUIDv4.
- [x] Nettoyage mineur : `menu/favorite` GET dupliquait des champs `cat_*` en plus de `category` dans la réponse
- [x] Vérif manuelle bout en bout (login → categories/tags avec vrais UUIDs → créer recette avec tags →
      la relire avec category/tags/author → favoris (ajout + liste) → recherche par ingrédients →
      menu favori create+read) — tout fonctionne. Pages principales (`/recipes`, `/menu`, `/favorites`,
      `/profile`, `/admin*`) renvoient 200.
- [x] `/recipes/new` renvoie 500 — diagnostiqué (voir note sous Phase CF-2/vérif Workers), reporté
- [x] Exécution migration des données réelles (doublon de la ligne Phase 0 — fait, voir plus bas)

## Phase 4 — Cutover (obsolète, remplacée par CF-4 ci-dessous)
- Décision mise à jour suite au pivot Turso→Cloudflare : `lib/supabase/*` est **gardé**
  (Storage uniquement, pas DB/Auth) — voir CF-4 pour le détail à jour.

## Phase 5 — Sécurité (checkpoint final)
- [ ] Revue ciblée cookies / rotation session / rate limiting / tokens d'invite / paramétrage SQL

---

## Phase CF-0 — Spike Cloudflare Workers + D1 (voir tasks/plan.md "Résultat du spike")
- [x] Installer `@opennextjs/cloudflare` + `wrangler` (devDependencies)
- [x] Next.js 16.0.8 → 16.5.0 (exigé par `@opennextjs/cloudflare >=16.4.5`)
- [x] `wrangler.jsonc` avec binding D1 (`DB` → `a-table-dev`), `open-next.config.ts`,
      `initOpenNextCloudflareForDev()`
- [x] D1 locale créée, schéma appliqué (`wrangler d1 execute --local --file=lib/turso/schema.sql`)
- [x] Vérifié empiriquement : `RETURNING` fonctionne sur INSERT/UPDATE D1 local
- [x] Vérifié empiriquement : `env.DB` accessible depuis un Route Handler dynamique via `getCloudflareContext()`
- [x] Vérifié empiriquement : `crypto.scrypt` fonctionne sous le runtime Workers (preview OpenNext)
- [x] Vérifié empiriquement : `proxy.ts` (middleware Node.js) **casse toutes les requêtes** —
      confirmé par isolation A/B, corrobore un bug connu upstream (opennextjs-cloudflare #1487)
- [x] Effet de bord noté : types `Response.json()` plus stricts sous Workers (~15 fichiers à corriger)

## Phase CF-1 — Nouvelle couche d'accès (lib/db/*) + redesign de la gate d'auth
- [x] `lib/db/client.ts`, `lib/db/auth.ts` (remplace `lib/turso/client.ts`, `lib/turso/auth.ts`) —
      interface d'appel identique, `foreign_keys` activé par défaut sur D1 (pas besoin du PRAGMA
      qu'il fallait sur libSQL)
- [x] **Supprimé `proxy.ts`**, gate d'auth déplacée dans `app/(main)/layout.tsx` (redirect si pas de
      session) et `app/(auth)/login/page.tsx` (redirect si déjà connecté ; formulaire extrait dans
      `components/auth/login-form.tsx`)
- [x] Corrigé les ~25 fichiers avec `res.json()` typé `unknown` (assertions de type explicites)
- [x] `worker-configuration.d.ts` régénéré avec `wrangler types --env-interface CloudflareEnv`
      (sinon `env.DB` n'est pas typé — le nom par défaut généré ne correspondait pas à l'interface
      attendue par `getCloudflareContext()`)
- [x] Bug trouvé et contourné : régression Next.js 16.5.0 avec `@opennextjs/cloudflare`
      ([issue #1530](https://github.com/opennextjs/opennextjs-cloudflare/issues/1530), ouverte,
      non corrigée) — 500 systématique même sans `proxy.ts`. Next.js épinglé en dur à `16.4.6`.
- [x] RETURNING : confirmé déjà compatible, aucune réécriture nécessaire

## Phase CF-2 — Repasser les routes/pages
- [x] 28 fichiers (routes API + pages) basculés de `@/lib/turso/*` vers `@/lib/db/*` — changement
      d'import seul, aucune requête SQL modifiée (même interface `execute`/`batch`)
- [x] 2 fichiers (`menu/favorite`, `menu/generate`) avaient un type `Client` (libSQL) à remplacer
      par le nouveau type `Db` exporté par `lib/db/client.ts`

## Vérifié bout en bout sous le vrai runtime Workers (`pnpm cf:preview`)
- [x] Login ok/ko, cookie `Secure/httpOnly/sameSite`, gate page protégée (avec/sans cookie),
      redirection `/login`→`/recipes` si déjà connecté, logout
- [x] `/categories` et toutes les pages principales (`/recipes`, `/menu`, `/favorites`, `/profile`,
      `/admin*`, `/search-ingredients`) → 200
- [x] `/recipes/new` renvoie toujours 500 — **diagnostiqué (2026-12-03)** : `components/shared/image-upload.tsx`
      appelle `createClient()` (Supabase) au rendu, sans condition ; `RecipeForm` affiche toujours
      `ImageUpload`. Plante dès que `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` sont
      absentes (aucun `.env.local` dans cet environnement) — pas un bug D1/Workers, c'est le
      problème d'upload d'images déjà identifié (Storage Supabase, session auth Supabase qui
      n'existe plus).

## Fix upload d'images (2026-12-03)
- [x] Première passe : proxy serveur avec `createAdminClient()` (Supabase Storage, service role
      key) — fonctionnait mais dépendait encore de Supabase pour le stockage.

## Stockage d'images → Cloudflare R2, suppression complète de Supabase (2026-12-03)
- [x] Binding R2 `RECIPE_IMAGES` dans `wrangler.jsonc` (bucket `a-table-recipe-images`),
      `worker-configuration.d.ts` régénéré
- [x] `app/api/upload/route.ts` réécrit : upload/delete directement sur R2 (`env.RECIPE_IMAGES`),
      plus aucune trace de Supabase. Retourne un **chemin relatif** (`/api/images/...`), pas une
      URL absolue — fonctionne sans config `next/image` (`remotePatterns`) quel que soit le domaine.
- [x] `app/api/images/[...key]/route.ts` : nouvelle route qui sert les objets R2 (public, comme
      l'était le bucket Supabase d'origine), cache immuable (clé horodatée)
- [x] **Testé réellement de bout en bout en local** (contrairement à Supabase Storage, pas besoin
      de credentials externes) : upload d'une vraie image → récupération → comparaison d'octets
      identique → suppression → 404 après coup. Tout passe.
- [x] `scripts/migrate-images-to-r2.mjs` : migre les 5 recettes qui avaient une image sur Supabase
      Storage (URLs publiques, pas besoin de credentials) vers R2 local, met à jour `image_url`
      dans D1. Vérifié : image de 2,5 Mo re-servie correctement après migration.
- [x] `next.config.ts` : `images.remotePatterns` (Supabase) supprimé, plus nécessaire
- [x] Suppression complète du reste de Supabase : `lib/supabase/{client,server,proxy}.ts`,
      `@supabase/ssr`/`@supabase/supabase-js` (dépendances), scripts `supabase:*` de `package.json`,
      `types/database.ts` (généré, mort), `app/api/cron/keep-alive` (pingait Supabase, n'a plus de
      raison d'être), entrée cron correspondante dans `vercel.json`
- [x] `CLAUDE.md`/`.env.example` mis à jour : plus aucune mention Supabase hors historique
      (`supabase/` = schéma Postgres d'origine, gardé comme référence, jamais exécuté par l'app)
- [x] Revérifié après coup : `tsc` clean, aucune référence Supabase restante dans le code actif
      (hors 3 commentaires historiques inoffensifs), toutes les pages → 200, image migrée affichée
      correctement sur la fiche recette

## Migration des vraies données Supabase → D1 locale (2026-12-03)
- [x] Connexion en **lecture seule** à Supabase Postgres (`scripts/pg-export.mjs`, `SET SESSION
      CHARACTERISTICS AS TRANSACTION READ ONLY`, credentials dans `postgres.env` — gitignoré)
- [x] `scripts/migrate-postgres-to-d1.mjs` : importe categories (5), tags (13), recipes (227),
      recipe_tags (44) dans la D1 locale (écriture directe dans le fichier sqlite miniflare, pas
      de risque pour Supabase). Décision actée : comptes utilisateurs et favoris **non migrés**
      (`created_by` → NULL), tout le monde sera réinvité.
- [x] Bug trouvé et corrigé en testant avec les vraies données : **D1 limite le nombre de
      paramètres liés par requête**. Le pattern `recipe_tags rt WHERE rt.recipe_id IN (?,?,?...)`
      avec un paramètre par recette fonctionnait avec 1-2 recettes de test, cassait avec 227
      vraies recettes (`too many SQL variables`). Corrigé dans 7 fichiers
      (`app/(main)/recipes/page.tsx`, `app/(main)/favorites/page.tsx`, `app/api/recipes/route.ts`,
      `app/api/recipes/favorites/route.ts`, `app/api/recipes/search-by-ingredients/route.ts`,
      `app/api/menu/favorite/route.ts`, `app/api/menu/generate/route.ts`) en remplaçant le filtre
      par liste d'ids par un nouvel helper partagé `lib/db/queries.ts#fetchAllTagsByRecipe()` —
      `recipe_tags` est une petite table, on la charge entière et on groupe en JS plutôt que de
      filtrer dynamiquement par ids.
- [x] Revérifié avec les vraies données après le fix : `/recipes`, `/favorites`, `/menu`,
      recherche par ingrédients, génération de menu → 200, tags correctement associés.

## Phase CF-3 — Déploiement
- [ ] `wrangler deploy`, secrets Cloudflare, domaine

## Phase CF-4 — Cutover final (2026-12-03, avant tout déploiement réel)
- [x] Retiré `@libsql/client` (plus aucune référence dans le code), `lib/turso/*`
      (schema.sql déplacé vers `lib/db/schema.sql`, client.ts/auth.ts/proxy.ts supprimés —
      tout était déjà mort depuis CF-2), `scripts/turso-apply-schema.mjs`,
      `scripts/verify-phase0.mjs`, `scripts/poc-turso-auth.mjs`
- [x] `scripts/migrate-postgres-to-d1.mjs` réécrit sans `@libsql/client`, utilise
      `node:sqlite` (`DatabaseSync`, stable depuis Node 22.5+) pour écrire dans le fichier
      D1 local — revérifié, réimporte les mêmes données (227 recettes, 13 tags, 5 catégories, 44 liaisons)
- [x] `.env.example` mis à jour : plus de section Supabase DB/Auth (D1 = binding Cloudflare,
      aucune variable requise), section Supabase recentrée "Storage uniquement" (upload cassé,
      voir plus haut), rien à ajouter pour D1 côté `.env` (config vit dans `wrangler.jsonc`)
- [x] `CLAUDE.md` mis à jour : stack réelle (Cloudflare Workers + D1, auth maison, Next.js épinglé
      16.4.6 + raison), structure du projet actualisée (`lib/db/*`, `lib/supabase/` = Storage
      seulement), limite de paramètres D1 documentée comme pattern à éviter
- [x] Vérifié après coup : `tsc` clean, `pnpm dev` fonctionne toujours (login, `/recipes`, `/menu`),
      schéma s'applique depuis son nouveau chemin (`lib/db/schema.sql`)
- [ ] Déséping Next.js de `16.4.6` dès qu'`@opennextjs/cloudflare` corrige #1530
- [x] `app/api/cron/keep-alive` : supprimé (2026-12-03, avec le reste de Supabase) — n'avait plus
      de raison d'être, Storage a migré vers R2
- [ ] Reste volontairement non fait avant un vrai déploiement (CF-3) : schéma + données sur la
      vraie D1 distante (actuellement vide), premier admin, `wrangler deploy`, secrets/domaine
