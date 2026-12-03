# Migration Supabase → Turso, avec auth solide

## Contexte

L'app "À Table!" utilise Supabase pour trois choses : la base Postgres (5 tables, RLS), l'Auth
(login + invitations admin), et le Storage (images de recettes, cf. `next.config.ts` remotePattern
`*.supabase.co/storage`). Objectif : remplacer Supabase par Turso (libSQL) pour la base, sans
affaiblir l'authentification — Turso n'a ni Auth intégrée ni RLS, donc cette couche est reconstruite
en code applicatif.

Un POC (`scripts/poc-turso-auth.mjs`, validé) prouve que signup/login/session/logout fonctionnent sur
libSQL avec `crypto.scrypt` + table `sessions`. L'audit des 19 policies RLS actuelles a montré
qu'elles sont en réalité simples : presque tout se résume à "l'utilisateur est connecté", avec deux
exceptions (chacun modifie son propre profil ; categories/tags réservés aux admins).

Décisions actées :
- **Invitations** : pas d'email automatique — l'admin génère un lien à usage unique et le transmet
  lui-même (pas de dépendance externe type Resend).
- **Auth** : on durcit le POC maison (scrypt + sessions en DB) plutôt qu'une librairie (pas
  d'adapter Turso officiel pour Auth.js).
- **Storage** : hors scope de cette migration — Supabase Storage reste utilisé pour les images
  (seule brique Supabase conservée), à migrer séparément si besoin un jour.
- Correction délibérée au passage : `recipes.created_by` n'avait pas de `ON DELETE` explicite sur
  Postgres (supprimer un profil ayant créé des recettes échouerait). Le nouveau schéma Turso met
  `ON DELETE SET NULL`.

## Dépendances entre composants

```
lib/turso/client.ts (connexion DB)
        │
        ▼
lib/turso/schema.sql (users, sessions, invites, login_attempts, categories, tags, recipes, recipe_tags)
        │
        ▼
lib/turso/auth.ts (hash/verify, signIn/signOut, getUser/getProfile/isAdmin, rate limiting)
        │
        ├──▶ proxy.ts + lib/turso/proxy.ts (gate toutes les routes)
        ├──▶ app/(auth)/login/page.tsx + POST /api/auth/login
        ├──▶ POST /api/auth/logout
        └──▶ ~15 routes API / pages qui appellent getUser/getProfile/isAdmin aujourd'hui
                │
                ▼
        app/api/admin/invite, app/api/admin/users/[id], app/api/profile/password
                │
                ▼
        app/api/categories, tags, recipes, recipe_tags, menu/*  (portage mécanique)
                │
                ▼
        Cutover: suppression packages/fichiers Supabase, migration des données réelles
```

L'auth est le chemin critique : rien d'autre ne peut être vérifié avant qu'elle fonctionne de bout
en bout.

## Phases

### Phase 0 — Fondations Turso
`lib/turso/client.ts`, `lib/turso/schema.sql` (UUID→TEXT via `crypto.randomUUID()`, timestamps en
TEXT ISO, pas de `CREATE POLICY`, recherche full-text → `LIKE` simple — le volume d'une app
familiale ne justifie pas FTS5, `// ponytail: upgrade vers FTS5 si la recherche devient lente`),
script de migration de données Postgres → Turso.

### Phase 1 — Auth core (tranche prioritaire)
`lib/turso/auth.ts` (scrypt + `timingSafeEqual` du POC, + rate limiting en DB via
`login_attempts`, cookies `httpOnly`/`secure`/`sameSite=lax`, expiration glissante,
`getUser`/`getProfile`/`isAdmin` à signature identique à `lib/supabase/server.ts`),
`proxy.ts` + `lib/turso/proxy.ts` (remplace `lib/supabase/proxy.ts`), réécriture de
`app/(auth)/login/page.tsx` pour poster vers `POST /api/auth/login` (un cookie httpOnly ne se pose
pas depuis le client), nouvelle route `POST /api/auth/logout`.

### Phase 2 — Admin & gestion de compte
Invitation par lien à usage unique (table `invites`), page `app/(auth)/invite/[token]/page.tsx`,
`app/api/admin/users/[id]` réécrit en requêtes Turso directes (plus de "client admin bypass RLS"),
`app/api/profile/password` vérifie l'ancien mot de passe via `verifyPassword()` direct.

### Phase 3 — Portage des données
Portage mécanique des routes/pages categories/tags/recipes/recipe_tags/menu/favorites vers le
client Turso et `lib/turso/auth`. Exécution de la migration de données réelles.

### Phase 4 — Cutover
Suppression `@supabase/ssr`, `@supabase/supabase-js`, `lib/supabase/*` ; `.env.example` →
`TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` ; décision cron `keep-alive` (probablement obsolète sur
Turso, à vérifier plutôt que supposer) ; mise à jour `CLAUDE.md`.

### Phase 5 — Revue de sécurité
Repasse ciblée sur `lib/turso/auth.ts` et les routes login/logout/invite : cookies, rotation de
session, rate limiting, paramétrage SQL, tokens d'invite à usage unique + expiration.

## Fichiers critiques
- `lib/turso/auth.ts`, `proxy.ts` + `lib/turso/proxy.ts`, `app/(auth)/login/page.tsx`,
  `app/api/auth/login`, `app/api/auth/logout`, `app/api/admin/invite/route.ts`,
  `app/api/admin/users/[id]/route.ts`, `app/api/profile/password/route.ts`,
  `lib/turso/schema.sql`, `scripts/poc-turso-auth.mjs` (base de départ).

## Vérification de bout en bout
1. Phase 0 : script Node applique le schéma + insère une ligne par table sur un fichier local.
2. Phase 1 : `pnpm dev`, test manuel login/session/logout/rate-limit.
3. Phase 2 : flux invite → accept → login ; gestion des rôles.
4. Phase 3 : navigation complète de l'app en dev contre Turso, aucune régression visible.
5. Phase 5 : relecture sécurité ciblée avant de considérer la bascule terminée.

Travail effectué en mode autonome sur la branche `feat/turso-migration` (pas sur `main`).

---

## Pivot (2026-12-02) — Cloudflare Workers + D1 au lieu de Turso cloud

Supabase a annoncé début octobre 2026 le rachat de Turso — ça annule l'objectif initial de sortir de
l'écosystème Supabase. Après discussion :

- **Hébergement** : Cloudflare Workers via **OpenNext** (pas vinext, trop jeune pour une app
  existante — Cloudflare recommande lui-même OpenNext pour la migration d'une app existante,
  vinext pour du neuf). Next.js reste le framework pour l'instant ; une réécriture complète du
  frontend sans Next.js est envisagée séparément, dans un autre worktree, voir
  [issue #4](https://github.com/benjaminParisel/a-table/issues/4) (inventaire fonctionnel iso-fonctionnel).
- **Base de données** : Cloudflare D1 au lieu de Turso cloud. Même moteur SQLite que libSQL, donc
  `lib/turso/schema.sql` reste presque intégralement valable — ce qui change, c'est la couche
  d'accès (binding Workers `env.DB` au lieu d'un client réseau `@libsql/client`).
- **Coût** : gratuit dans les deux cas pour ce trafic (Workers Free 100k req/jour, D1 Free 5M
  lectures/100k écritures par jour, 5 Go) — le choix ne se fait pas sur le prix.

### Inconnues à valider avant de tout réécrire (Phase CF-0)

Recherche documentaire (OpenNext + docs Cloudflare D1 officielles) a laissé des zones d'ombre
sciemment non devinées :
- **`RETURNING` sur INSERT/UPDATE** : non documenté sur les pages D1 consultées (`run()`/`all()`/
  `first()` sont couverts, pas de mention de RETURNING). Notre code actuel (`lib/turso/auth.ts` et
  les routes portées) s'appuie beaucoup sur `RETURNING *`/`RETURNING <cols>`. À tester empiriquement
  sur D1 local avant de décider s'il faut réécrire en INSERT+SELECT séparé partout.
- **Accès à D1 depuis `proxy.ts`** (middleware Next 16, appelé sur chaque requête pour la gate
  d'auth) : non couvert par la doc OpenNext consultée. C'est le point le plus critique — toute
  l'auth en dépend.
- **`node:crypto` scrypt sous le runtime Workers** : support `node:crypto` complet annoncé par
  Cloudflare (changelog avril 2025), mais `scrypt` spécifiquement seulement confirmé par une source
  tierce. Toute l'auth maison (hash de mot de passe) en dépend.
- **Pas de transactions `BEGIN`/`COMMIT`** (D1 les rejette) — `.batch([...])` est le mécanisme
  transactionnel, comme avec libSQL, mais l'API d'appel diffère (`env.DB.prepare(sql).bind(...)`
  passés en tableau à `.batch()`, pas des objets `{sql, args}` bruts).
- **Binding non réutilisable entre requêtes** : contrairement au singleton `getDb()` de
  `lib/turso/client.ts`, `env.DB` doit être récupéré à chaque requête via `getCloudflareContext()`
  (variante sync pour le rendu dynamique, async pour l'ISR/SSG) — pas de client global mis en cache.

### Phases

- **CF-0 (spike)** : installer `@opennextjs/cloudflare` + `wrangler`, config minimale (`wrangler.jsonc`,
  `open-next.config.ts`, `initOpenNextCloudflareForDev()` dans `next.config.ts`), D1 locale, et un
  script de vérif qui teste concrètement RETURNING, l'accès D1 depuis un `proxy.ts` minimal, et
  `scrypt` sous `wrangler dev`/preview OpenNext. On ne réécrit rien tant que ces trois points ne
  sont pas tranchés.
- **CF-1** : nouvelle couche d'accès (`lib/db/client.ts` + `lib/db/auth.ts`, renomme `lib/turso/*`
  puisque Turso n'est plus la cible) adaptée au résultat de la phase CF-0.
- **CF-2** : repasser mécaniquement toutes les routes/pages déjà portées vers Turso (même travail
  qu'avant, nouvelle cible).
- **CF-3** : déploiement (`wrangler deploy`, secrets, domaine).
- **CF-4** : cutover final — retirer `@libsql/client`, `lib/turso/*`, `scripts/turso-*`, mettre à
  jour `CLAUDE.md`.

### Résultat du spike CF-0 (2026-12-02)

Testé empiriquement (D1 local réel via `wrangler d1 execute`/`opennextjs-cloudflare preview`, pas
juste de la doc) :

| Inconnue | Résultat |
|---|---|
| `RETURNING` sur INSERT/UPDATE | ✅ Fonctionne (testé via `wrangler d1 execute`) |
| Accès D1 (`getCloudflareContext().env.DB`) depuis un Route Handler / Server Component dynamique | ✅ Fonctionne |
| `crypto.scrypt` (node:crypto) sous le runtime Workers | ✅ Fonctionne (hash + comparaison validés) |
| **`proxy.ts` (middleware Node.js, obligatoire en Next 16)** | ❌ **Casse toutes les requêtes** (500 systématique), y compris les assets statiques. Confirmé par isolation (A/B avec/sans `proxy.ts`, sur Next 16.4.5 ET 16.5.0 — le problème ne vient pas de la version de Next, uniquement de la présence de `proxy.ts`). Corrobore 3 rapports indépendants sur GitHub (issue `opennextjs-cloudflare` #1487, ouverte, + 2 autres repos avec le même symptôme) : le support du middleware Node.js par OpenNext/Cloudflare est expérimental et actuellement cassé. |

**Conséquence directe** : l'architecture actuelle (gate d'auth centralisée dans `proxy.ts`, qui
vérifie la session en base à chaque requête) ne peut pas être utilisée telle quelle sur Cloudflare
Workers aujourd'hui. Il faut déplacer la logique de redirection dans chaque layout/page concerné
(ex: `app/(main)/layout.tsx` fait déjà `getUser()`/`redirect("/login")` — généraliser ce pattern,
et ajouter le check inverse sur `/login`). C'est plus de travail de portage que prévu, mais pas un
blocage : les routes API gèrent déjà leur propre auth indépendamment de `proxy.ts`.

**Effet de bord découvert** : sous le runtime Workers, les types `Response`/`fetch` deviennent plus
stricts (`res.json()` retourne `unknown` au lieu de `any`) — casse la vérification de types sur
~15 fichiers existants (appels `fetch` côté client). Pas un problème runtime, juste un nettoyage de
types à faire en CF-1/2 (ajouter des types explicites ou des assertions aux retours `res.json()`).

**Dépendance mise à jour** : Next.js passé de 16.0.8 à 16.5.0 (`@opennextjs/cloudflare` exige
`>=16.4.5`). Build + tsc + smoke-test manuel OK après upgrade, aucune régression observée.

Scaffolding ajouté (committé) : `wrangler.jsonc` (binding D1 `DB` → base `a-table-dev`, région
WEUR), `open-next.config.ts`, `initOpenNextCloudflareForDev()` dans `next.config.ts`, scripts
`cf:preview`/`cf:deploy`. `.open-next/`, `.wrangler/`, `worker-configuration.d.ts` gitignorés
(régénérables, lourds).

**Note d'environnement** : `wrangler` exige Node >=22.12.0 ; ce poste a Node 20.20.2 par défaut
(nvm) mais aussi 24.21.0 d'installé — préfixer les commandes wrangler/opennextjs-cloudflare avec
`export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"`.

## Phases CF-1 et CF-2 terminées (2026-12-03)

### CF-1 — Nouvelle couche d'accès + gate d'auth

- `lib/db/client.ts` : wrapper autour de `env.DB` (binding D1 via `getCloudflareContext()`),
  expose `getDb().execute({sql, args})`/`.batch([...])` — **même forme d'appel que l'ancien
  client libSQL** (`lib/turso/client.ts`), pour que le portage CF-2 ne soit qu'un changement
  de chemin d'import, pas une réécriture SQL.
- `lib/db/auth.ts` : copie quasi identique de `lib/turso/auth.ts` (même interface
  `getUser`/`getProfile`/`isAdmin`/`signIn`/`signOut`/`createInvite`/`acceptInvite`), seul le
  client sous-jacent change. `node:crypto` `scrypt` et `cookies()` de `next/headers`
  fonctionnent sans adaptation sous Workers.
- **`proxy.ts` supprimé** (cassait tout sous Workers, cf. spike CF-0). Gate d'auth déplacée :
  `app/(main)/layout.tsx` fait `redirect("/login")` si pas de session ; `app/(auth)/login/page.tsx`
  devient un Server Component qui fait `redirect("/recipes")` si déjà connecté (le formulaire
  client déplacé dans `components/auth/login-form.tsx`).
- `worker-configuration.d.ts` régénéré avec `wrangler types --env-interface CloudflareEnv` (le nom
  par défaut `Env` ne correspond pas à l'interface `CloudflareEnv` que `getCloudflareContext()`
  attend — sans ce flag, `env.DB` n'est pas typé).
- Les ~25 erreurs de typage `res.json()` → `unknown` (effet de bord noté en CF-0) corrigées par des
  assertions de type explicites au point d'appel, pas de changement de comportement runtime.

### CF-2 — Portage des routes/pages

Remplacement mécanique de l'import `@/lib/turso/{client,auth}` → `@/lib/db/{client,auth}` sur les
28 fichiers consommateurs (routes API + pages) — aucune requête SQL modifiée, grâce à l'interface
identique de `lib/db/client.ts`. Deux fichiers (`app/api/menu/favorite/route.ts`,
`app/api/menu/generate/route.ts`) avaient un paramètre typé `Client` (de `@libsql/client`) à
remplacer par le nouveau type `Db` exporté par `lib/db/client.ts`.

### Bug découvert et contourné : régression Next.js 16.5.0 × OpenNext

Après la suppression de `proxy.ts`, le build Workers renvoyait encore une 500 systématique — mais
une **erreur différente** de celle du spike CF-0 : `Dynamic require of
"/.next/server/functions-config-manifest.json" is not supported`. Recherche confirmée : régression
connue, [opennextjs-cloudflare#1530](https://github.com/opennextjs/opennextjs-cloudflare/issues/1530)
(ouverte, non corrigée au 2026-12-03) — Next 16.5.0 a ajouté un `getMiddlewareConfig()` synchrone
non patché par l'adapter OpenNext, qui plante sur workerd. L'auteur du ticket confirme Next 16.4.6
non affecté. **Next.js épinglé en dur à `16.4.6`** (pas de `^`, pour ne pas re-dériver vers 16.5+ à
la prochaine install) — à déséping dès qu'une version patchée d'`@opennextjs/cloudflare` sort.

### Vérifié bout en bout sous le vrai runtime Workers (`pnpm cf:preview`, pas juste `next dev`)

Login (ok/ko), cookie `Secure/httpOnly/sameSite`, gate sur page protégée (avec et sans cookie),
redirection `/login`→`/recipes` si déjà connecté, logout, `/categories`, et toutes les pages
principales (`/recipes`, `/menu`, `/favorites`, `/profile`, `/admin*`, `/search-ingredients`) → 200.

**Connu restant** : `/recipes/new` renvoie toujours 500 sous Workers (même bug que celui déjà noté
sous Turso/Vercel, pas encore diagnostiqué).

### Comment lancer en local

- Itération rapide (recommandé pendant le dev) : `pnpm dev` — `next dev` classique, le binding D1
  local est fourni par `initOpenNextCloudflareForDev()` (déjà appelé dans `next.config.ts`).
- Validation finale sous le vrai runtime Workers : `export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH" && pnpm cf:preview`
  (build complet, plus lent, mais c'est la seule façon de reproduire fidèlement la prod).
- Les deux pointent vers la même base D1 locale (`a-table-dev`, persistée dans `.wrangler/state/`,
  gitignorée) — aucun risque pour la prod (Vercel/`main`), aucune ressource Cloudflare réelle n'est
  provisionnée (ça, c'est CF-3, pas encore commencé).
