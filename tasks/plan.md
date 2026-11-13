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
