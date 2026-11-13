# Todo — Migration Turso

Voir `tasks/plan.md` pour le contexte complet.

## Phase 0 — Fondations
- [x] `lib/turso/client.ts` (client libSQL, fichier local en dev / URL+token en prod)
- [x] `lib/turso/schema.sql` (users, sessions, login_attempts, invites, categories, tags, recipes, recipe_tags)
- [ ] Script de migration de données Postgres → Turso (reporté en phase 3, besoin des creds Supabase réelles)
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
- [ ] `app/api/categories`, `app/api/tags` (+ `[id]`)
- [ ] `app/api/recipes` (+ `[id]`, `favorites`, `search-by-ingredients`, `import`)
- [ ] `app/api/menu/generate`, `app/api/menu/favorite`
- [ ] Pages `app/(main)/admin/*`, `app/(main)/profile`, `app/(main)/favorites`, `app/(main)/layout.tsx`
- [ ] Exécution migration des données réelles
- [ ] Vérif : navigation complète de l'app en dev contre Turso

## Phase 4 — Cutover
- [ ] Retirer `@supabase/ssr`, `@supabase/supabase-js`, `lib/supabase/*`
- [ ] `.env.example` → variables Turso
- [ ] Vérifier le sort de `app/api/cron/keep-alive`
- [ ] Mettre à jour `CLAUDE.md`

## Phase 5 — Sécurité (checkpoint final)
- [ ] Revue ciblée cookies / rotation session / rate limiting / tokens d'invite / paramétrage SQL
